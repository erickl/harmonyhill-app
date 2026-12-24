import * as bookingDao from "../daos/bookingDao.js";
import * as utils from "../utils.js";
import * as userService from "./userService.js";
import * as activityService from "./activityService.js";
import * as mealService from "./mealService.js";
import * as minibarService from "./minibarService.js";
import * as subTaskService from "./subTaskService.js";
import {commitTx, decideCommit} from "../daos/dao.js";



/**
 * Get the collection which is updated live as updates come in from other users
 * @param {*} setDocs, the setter callback, in which to save the updating DB documents 
 * @param {*} filterOptions 
 * @param {*} onError 
 */
export function subscribe(setDocs, filterOptions = {}, onError) {
    return bookingDao.subscribe(setDocs, filterOptions, onError);
}

export async function getOne(id) {
    const booking = await bookingDao.getOne(id);
    return booking;
}

export async function getHouse(bookingId) {
    const booking = await bookingDao.getOne(bookingId);
    if(booking) {
        return booking.house;
    }
    return "";
}

// todo: maybe "house" should be an input?
export async function getPromotions() {
    return await bookingDao.getPromotions();
}

export function enhanceBookings(bookings) {
    const enhance = (booking) => {
        const newBooking = utils.deepCopy(booking);

        newBooking.checkInAt_wwwddMMM = utils.to_www_ddMMM(booking.checkInAt);
        newBooking.checkOutAt_wwwddMMM = utils.to_www_ddMMM(booking.checkOutAt);

        newBooking.checkInAt = utils.toDateTime(booking.checkInAt);
        newBooking.checkOutAt = utils.toDateTime(booking.checkOutAt);

        newBooking.nightsCount = calculateNightsStayed(booking.checkInAt, booking.checkOutAt);
        newBooking.guestPaid = booking.guestPaid * newBooking.nightsCount;

        newBooking.checkInAt = booking.checkInAt.startOf('day');
        newBooking.checkOutAt = booking.checkOutAt.startOf('day');

        return newBooking;
    }

    const enhancedBookings = Array.isArray(bookings) ? bookings.map(enhance) : enhance(bookings);
    return enhancedBookings;
}

/**
 * house=Harmony Hill|Jungle Nook
 * date=Date object (new Date(...)) the date can be any date which is between checkInAt and checkOutAt (inclusive range)
 */
export async function get(filterOptions = {}, onError = null) {
    const bookings = await bookingDao.get(filterOptions, onError);
    const enhancedBookings = enhanceBookings(bookings);
    return enhancedBookings;
}

export async function getCurrent(filterOptions = {}, onError = null) {
    filterOptions.date = utils.today();
    return await bookingDao.get(filterOptions, onError);
}

export function calculateNightsStayed(checkInAtInput, checkOutAtInput) {
    let checkInAt = utils.toDateTime(checkInAtInput);
    let checkOutAt = utils.toDateTime(checkOutAtInput);
    checkInAt = checkInAt.startOf('day');
    checkOutAt = checkOutAt.startOf('day');
    const diffInDays = checkOutAt.diff(checkInAt, 'days');
    return diffInDays.days;
}

export async function add(bookingData, enableSubTasks, onError, writes = []) {
    const commit = decideCommit(writes);
    const bookingObject = await mapBookingObject(bookingData);
    const result = await bookingDao.add(bookingObject, onError, writes);
    if(result === false) return false;

    if(enableSubTasks) {
        const addSubTasksResult = await addSubTasks(result, onError, writes);
        if(addSubTasksResult === false) return false;
    }

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }
    return result;
}

export async function update(bookingId, bookingUpdateData, onError, writes = []) {
    const commit = decideCommit(writes);
    
    const oldBooking = await bookingDao.getOne(bookingId);
    const bookingUpdate = await mapBookingObject(bookingUpdateData);    
    const result = await bookingDao.update(bookingId, bookingUpdate, onError, writes);
    if(result === false) return false;

    // Only when the check-in date moved, or any manually changed deadlines would be overwritten
    if(oldBooking?.checkInAt && !oldBooking.checkInAt.startOf('day').equals(result.checkInAt.startOf('day'))) {
        const updateSubTasksResult = await updateSubTaskDeadlines(result, onError, writes);
        if(updateSubTasksResult === false) return false;
    }

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

/**
 * Only admin can delete bookings. It will be logged in the deleted collection
 */
export async function remove(booking, onError, writes = []) {   
    const isAdmin = await userService.isAdmin();
    if(isAdmin === false) return false;

    const commit = decideCommit(writes);

    // To delete a booking, first delete all its activities, or they'll be dangling records (orphaned)
    const activities = await activityService.get(booking, {}, onError);
    for(const activity of activities) {
        let deleteActivityResult = false;
        
        // Removing it as a meal, will also remove its dishes
        if(activity.category === "meal") {
            deleteActivityResult = await mealService.removeMeal(activity, onError, writes);
        } else {
            deleteActivityResult = await activityService.remove(activity, onError, writes);
        }
        
        if(deleteActivityResult === false) return false;
    }

    // Delete subtasks
    const subTasks = await subTaskService.get(booking, {}, onError);
    for(const subTask of subTasks) {
        const deleteSubTaskResult = await subTaskService.remove(subTask, onError, writes);
        if(deleteSubTaskResult === false) return false;
    }

    // NOTE: Each booking will have a start count, maybe refills and end count of the minibar
    // These counts will be removed by the removal of the activity which was their origin 
    // (e.g. check in prep for start count, housekeeping for refill count, etc...)

    const result = await bookingDao.remove(booking.id, onError, writes);
    if(result === false) return false;

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }
    
    return result;
}

export async function mapBookingObject(data) {
    let booking = {};

    if(utils.isString(data?.dietaryRestrictions)) booking.dietaryRestrictions    = data.dietaryRestrictions    ;
    if(utils.isString(data?.country))             booking.country                = data.country.toLowerCase();  
    if(utils.isString(data?.customerInfo))        booking.customerInfo           = data.customerInfo ;
    if(utils.isString(data?.arrivalInfo))         booking.arrivalInfo            = data.arrivalInfo  ;
    if(utils.isString(data?.specialRequests))     booking.specialRequests        = data.specialRequests ;
    if(utils.isString(data?.promotions))          booking.promotions             = data.promotions   ;
    if(utils.isString(data?.source))              booking.source                 = data.source.toLowerCase();       
    if(utils.isString(data?.status))              booking.status                 = data.status.toLowerCase();       
    if(utils.isString(data?.house))               booking.house                  = data.house.toLowerCase();        
    if(utils.isString(data?.name))                booking.name                   = data.name         ;
    if(utils.isString(data?.phoneNumber))         booking.phoneNumber            = data.phoneNumber  ;
    if(utils.isString(data?.email))               booking.email                  = data.email        ;

    if(!utils.isEmpty(data?.guestCount))          booking.guestCount             = data.guestCount   ;
    
    if(utils.isAmount(data?.guestPaid))           booking.guestPaid              = data.guestPaid / data.nightsCount;
    if(utils.isAmount(data?.hostPayout))          booking.hostPayout             = data.hostPayout   ;
    if(utils.isString(data?.paymentComment))      booking.paymentComment         = data.paymentComment;
            
    if(utils.isDate(data?.checkInAt))             booking.checkInAt              = utils.toFireStoreTime(data.checkInAt)    ;
    if(utils.isDate(data?.checkOutAt))            booking.checkOutAt             = utils.toFireStoreTime(data.checkOutAt)   ;

    // Date is obligatory, but time might be set later, so might be null
    if(utils.exists(data, "checkInTime")) {
        booking.checkInTime = utils.isDate(data?.checkInTime) ? utils.toFireStoreTime(data.checkInTime) : null;
    }

    // Date is obligatory, but time might be set later, so might be null
    if(utils.exists(data, "checkOutTime")) {
        booking.checkOutTime = utils.isDate(data?.checkOutTime) ? utils.toFireStoreTime(data.checkOutTime) : null;
    }

    return booking;
}

export function validate(data, onError, onWarning) {
    try {
        if(utils.isEmpty(data)) {
            onError("Fill in all required fields to submit");
            return false;
        }

        if(utils.isEmpty(data.checkInAt)) {
            onError("Check-in date is empty");
            return false;
        }

        if(utils.isEmpty(data.checkOutAt)) {
            onError("Check-out date is empty");
            return false;
        }

        if(data.checkOutAt < data.checkInAt) {
            onError("Check-out date must be after check-in date");
            return false;
        }

        if(utils.isEmpty(data.name.trim()) || !utils.isString(data.name)) {
            onError("Booking name missing");
            return false;
        }

        if(utils.isEmpty(data.house.trim()) || !utils.isString(data.house)) {
            onError("Choose a house for the booking");
            return false;
        }

        if(utils.isEmpty(data.country.trim()) || !utils.isString(data.country)) {
            onError("Country is missing");
            return false;
        }

        if(!utils.isNumber(data.guestPaid)) {
            onError("Guest paid amount is missing");
            return false;
        }

        if(!utils.isNumber(data.hostPayout)) {
            onError("Host payout amount is missing");
            return false;
        }

        let warningText = null;
        if(data.guestPaid == 0) {
            warningText = "Guest paid is 0";
        }

        if(data.hostPayout == 0) {
            warningText = "Host payout is 0";
        }

        onWarning(warningText);
        
        if(!utils.isString(data.source)) {
            onError("Booking source data type wrong");
            return false;
        }

        const source = data.source ? data.source.trim().toLowerCase() : "";

        if(utils.isEmpty(source)) {
            onError("Booking source missing");
            return false;
        }

        if(source === "airbnb") {
            // Payout from AirBnB smaller since AirBnB takes a piece
            if(data.hostPayout >= data.guestPaid) {
                onError("Host payout should be less than what guest paid total, for an AirBnB booking");
                return false;
            }
        } else if(source === "direct") {
            // If direct, we keep the entire payment
            if(data.hostPayout != data.guestPaid) {
                onError("Host payout should be equal to what guest paid total, for a direct booking");
                return false;
            }
        } else if(source === "booking.com") {
            if(data.hostPayout >= data.guestPaid) {
                onError("Host payout should be less than what guest paid total, for an AirBnB booking");
                return false;
            }
        }
    } catch(e) {
        onError(`Unexpected booking validation error: ${e.message}`);
        return true; // A bug shouldn't prevent you from submitting?
    }

    onError(null);

    return true;
}

function getSubTaskDeadline(template, checkInAt) {
    return checkInAt.minus({days: template.daysBeforeCheckIn}).startOf('day');
}

async function getAutoSubTask(booking, template, onError) {
    const subTask = await subTaskService.getOne(booking, {key: template.key}, onError);
    if(subTask) return subTask;

    // todo: temporary, for sub tasks created before "key" existed. Remove once those bookings have passed
    const subTasks = await subTaskService.get(booking, {}, onError);
    return subTasks.find((s) => !s.key && s.title === template.title);
}

export async function addSubTasks(booking, onError, writes = []) {
    const commit = decideCommit(writes);
    const result = [];

    const getSubTaskTemplates = await subTaskService.getTemplates("settings-subtasks-bookings", onError);

    for(const template of getSubTaskTemplates) {
        const subTask = {
            key: template.id,
            title: template.title,
            description: template.description,
            deadlineAt: getSubTaskDeadline(template, booking.checkInAt),
        };
        const subTaskResult = await subTaskService.add(booking, subTask, onError, writes);
        if(subTaskResult === false) return false;
        result.push(subTaskResult);
    }

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }
    
    return result;
}

export async function updateSubTaskDeadlines(booking, onError, writes = []) {
    const commit = decideCommit(writes);
    const result = [];

    const getSubTaskTemplates = await subTaskService.getTemplates("settings-subtasks-bookings", onError);

    for(const template of getSubTaskTemplates) {
        const subTask = await getAutoSubTask(booking, template, onError);
        if(!subTask) continue;

        const deadlineAt = getSubTaskDeadline(template, booking.checkInAt);
        const subTaskResult = await subTaskService.update(subTask, {deadlineAt}, onError, writes);
        if(subTaskResult === false) return false;
        result.push(subTaskResult);
    }

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}
