import * as menuService from "./menuService.js";
import * as activityService from "./activityService.js";
import * as mealService from "./mealService.js";
import * as userService from "./userService.js";
import * as bookingDao from "../daos/bookingDao.js";
import * as inventoryService from "./inventoryService.js";
import {getCurrent as getCurrentBookings} from "./bookingService.js";
import * as utils from "../utils.js";
import {commitTx, decideCommit, getParent} from "../daos/dao.js";

export async function addOrEdit(activity, newMinibarEntry, onError, writes = []) {
    const commit = decideCommit(writes);

    const existing = await bookingDao.getExistingMinibar(newMinibarEntry, onError);

    // Actually let's include even zero-counts, because we also want to see their reserved and total numbers
    // const nonZeroItems = Object.entries(newMinibarEntry.items).filter(([name, quantities]) => {
    //     return (existing && existing.items[name] > 0) || quantities.count > 0;
    // });
    // const filteredItems = Object.fromEntries(nonZeroItems);

    const updatedMinibarEntry = {...newMinibarEntry};//, items: utils.deepCopy(filteredItems)};

    let minibarResult = false;

    if(existing !== null) {
        minibarResult = await bookingDao.updateMinibar(activity.bookingId, existing.id, updatedMinibarEntry, onError, writes);
    } else {
        minibarResult = await bookingDao.addMinibar(activity, updatedMinibarEntry, onError, writes);
    }

    if(minibarResult === false) return false;
    const result = {minibarCount: minibarResult};

    // If this is the end count, create a "minibar meal" activity, which will count as a final minibar sale 
    if(updatedMinibarEntry.type === "end") { 
        const booking = await getParent(activity);
        if(!booking) return false;
        
        const minibarMealResult = await addOrEditMinibarMeal(minibarResult, booking, onError, writes);
        // May be null, if no minibar items are taken
        if(minibarMealResult === false) return false;
        result.minibarMeal = minibarMealResult;
    }

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

async function addOrEditMinibarMeal(endCountEntry, booking, onError, writes = []) {
    const itemsSold = await calculateSale(endCountEntry, booking, onError);
    if(itemsSold === false) return false;

    const dishes = [];

    // Take each minibar item from inventory
    for(const [name, quantity] of Object.entries(itemsSold)) {
        if(quantity > 0) {
            const dish = await menuService.getOneByNameAndCourse(name, "minibar");
            if(!dish) {
                return onError(`Minibar item ${name} doesn't exist in our records. Contact admin, please`);
            }
           
            dish.quantity = quantity;
            dishes.push(dish);
        }
    }

    let result = false;

    const existingMinibarMeals = await activityService.get(booking, {subCategory: "minibar"}, onError);
    
    if(existingMinibarMeals === false || !existingMinibarMeals || existingMinibarMeals.length === 0) {
        // If nothing is taken from minibar
        if(utils.isEmpty(dishes)) {
            return null;
        }

        const minibarTypeInfo = await activityService.getActivityType({category: "meal", subCategory: "minibar"});
        const minibarActivity = activityService.getInitialActivityData(minibarTypeInfo);
        minibarActivity.startingAt = utils.now();
        minibarActivity.startingTime = utils.now();
        minibarActivity.assignedTo = await userService.getCurrentUserName();
        minibarActivity.assigneeAccept = true;
        minibarActivity.isFree = false;
        minibarActivity.status = "completed";
        minibarActivity.dishes = dishes;
        
        result = await mealService.addMeal(booking, minibarActivity, onError, writes);
    } else if(existingMinibarMeals.length > 1) {
        return onError(`Booking ${booking.id} has ${existingMinibarMeals.length}/1 minibar meals`);
    } else {
        const existingMinibarMeal = existingMinibarMeals[0];
        existingMinibarMeal.dishes = dishes;
        result = await mealService.update(booking, existingMinibarMeal, existingMinibarMeal, onError, writes);
    }
       
    if(result === false) return false;
    return result;
}

export async function calculateSale(endCount, booking, onError) {
    const startCount = await getCount(booking, "start", onError);
    if(!startCount) {
        return onError(`No start count found for booking ${booking.id}`);
    }

    const totalRefills = await getTotalRefills(booking, null, onError);
    
    const totalProvided = Object.entries(startCount.items).reduce((map, [name, counts]) => {
        map[name] = counts.count;
        return map;
    }, {});

    Object.entries(totalRefills).forEach(([name, quantity]) => {
        totalProvided[name] = utils.exists(totalProvided, name) ? totalProvided[name] + quantity : quantity;
    });

    const sales = utils.deepCopy(totalProvided);
    Object.entries(endCount.items).forEach(([name, quantities]) => {
        sales[name] = totalProvided[name] - quantities.count;
    });

    return sales;
}

/**
 * Return the number of reserved stock for each item.
 * 'Reserved' here means that the item is currently in the fridge of one of the villas
 * @param {*} filter. exceptHouse: get reserved stock in other house but the selected house 
 * @param {*} onError 
 */
export async function getReservedStock(filter, onError) {
    const exceptActivityId = utils.exists(filter, "exceptActivityId") ? filter.exceptActivityId : "";
    const exceptBookingId = utils.exists(filter, "exceptBookingId") ? filter.exceptBookingId : "";

    let reservedStock = {};
    const bookings = await getCurrentBookings(filter, onError);
    for(const booking of bookings) {
        if(booking.id === exceptBookingId) continue;

        const minibarCounts = await bookingDao.getMinibarCounts(booking.id, {}, onError);
        
        // If no start count, current booking not yet checked in => no reserved items
        const existingStartCount = minibarCounts.find((e) => e.type === "start");
        if(!existingStartCount) continue;
        
        // If end count exists, current booking is checked out => no reserved items
        const existingEndCount = minibarCounts.find((e) => e.type === "end");
        if(existingEndCount) continue;

        for(const minibarCount of minibarCounts) {
            // For current bookings, there should only be 'start' count and 'refill' counts (I.e. no 'end' counts)
            if(minibarCount.type !== "start" && minibarCount.type !== "refill") continue;
            
            if(minibarCount.activityId === exceptActivityId) continue;
            
            if(!minibarCount || !minibarCount.items || !utils.isJsonObject(minibarCount.items)) continue;
            
            for(const [name, quantities] of Object.entries(minibarCount.items)) {
                if(!utils.exists(reservedStock, name)) reservedStock[name] = 0;
                reservedStock[name] += quantities.count;
            }
        }
    }
    return reservedStock;
}

export async function getTotalStock(item, onError) {
    return await inventoryService.getCurrentQuantity(item, onError);
}

/**
 * Get available item stock for the given activity
 * @param {*} name 
 * @param {*} activity 
 * @param {*} onError 
 */
export async function getAvailableStock(item, activity, onError) {
    const quantity = await inventoryService.getCurrentQuantity(item, onError);
    const reservedStock = await getReservedStock({exceptActivityId: activity.id}, onError);
    const reservedItemStock = utils.exists(reservedStock, item.name) ? reservedStock.name : 0;
    return quantity - reservedItemStock;
}

export async function getTotalRefills(booking, beforeDate, onError) {
    const refillsFilter = { type: "refill"};
    if(beforeDate) refillsFilter.before = beforeDate;

    const refills = await get(booking, refillsFilter, onError);

    const total = refills.reduce((map, refill) => {
        Object.entries(refill.items).forEach(([name, quantity]) => {
            map[name] = utils.exists(map, name) ? map[name] + quantity.count : quantity.count;  
        });
        return map;
    }, {});

    return total;
}

export async function getTotalProvided(booking, beforeDate, onError) {
    const total = await getTotalRefills(booking, beforeDate, onError);

    const startCount = await getCount(booking, "start", onError);

    Object.entries(startCount.items).forEach(([name, quantities]) => {
        if(!utils.exists(total, name)) total[name] = 0;
        total[name] += quantities.count;
    });
    
    return total;
}

/**
 * @param {*} 
 * @param {*} filters type=sale|end|start|refill, activityId, bookingId
 * @param {*} onError 
 * @returns 
 */
export async function get(booking, filters, onError) {
    if(!booking || !booking.id) return null;
    return await bookingDao.getMinibarCounts(booking.id, filters, onError);
}

export async function getCount(booking, type, onError) {
    const counts = await get(booking, {"type": type}, onError);
    if(!counts || counts.length === 0) return {items:[]};
    return counts[0];
}

export async function removeCounts(activity, onError, writes = []) {
    const commit = decideCommit(writes);

    let result = true;

    const minibarCounts = await bookingDao.getMinibarCounts(activity.bookingId, {activityId : activity.id}, onError);
    for(const minibarCount of minibarCounts) {
        const removeMinibarCountResult = await bookingDao.removeMinibarCount(activity.bookingId, minibarCount.id, onError, writes);
        if(removeMinibarCountResult === false) return false;
    }

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function getSelection(onError) {
    const filter = { meal: "minibar" };
    const minibarSelection = await menuService.get(filter, onError);
    return minibarSelection;
}

/**
 * Filter out key-value pairs where the value is less than 1
 * @param {*} items a json object (a map with key-value pairs, where the value is a number)
 */
function filterZeroCounts(items) {
    const nonZeroItems = Object.entries(items).filter(([_, quantity]) => quantity > 0);
    return Object.fromEntries(nonZeroItems);
}
