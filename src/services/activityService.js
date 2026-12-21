import * as activityDao from '../daos/activityDao.js';
import * as bookingService from './bookingService.js';
import * as utils from "../utils.js";
import { getParent } from "../daos/dao.js";
import { getMealDishes } from "./mealService.js";
import { get as getIncome } from "../services/incomeService.js";
import { get as getExpense } from "../services/expenseService.js";
import * as storageDao from "../daos/storageDao.js";
import { commitTx, decideCommit } from "../daos/dao.js";
import { removeCounts as removeMinibarCounts } from "./minibarService.js";
import * as ActivityStatus from "../models/ActivityStatus.js";
import { Alert } from "../models/Alert.js";

export const sortActivitiesByDate = (activities) => {
    const enhancedActivities = enhanceActivities(activities);
    const activitiesByDate = enhancedActivities.reduce((m, activity) => {
        const date = activity.startingAt_ddMMM ? activity.startingAt_ddMMM : "Date TBD";
        if (!m[date]) m[date] = [];
        m[date].push(activity);
        return m;
    }, {});

    return activitiesByDate;
}

/**
 * @param {*} filterOptions = {category=transport|yoga|etc.., house=harmony hill|the jungle nook}
 * @returns list of all kinds of activities available (categories and subcategories)
 */
export async function getActivityTypes(filterOptions = {}) {
    return await activityDao.getTypes(filterOptions);
}

export async function getActivityType(activity) {
    const filter = {};
    if (activity.category) filter.category = activity.category;
    if (activity.subCategory) filter.subCategory = activity.subCategory;
    if (activity.house) filter.house = activity.house;
    const menuItems = await getActivityTypes(filter);
    return menuItems.length > 0 ? menuItems[0] : null;
}

export function getInitialActivityData(activityType) {
    
   
    const activity = {
        category: activityType.category,
        subCategory: activityType.subCategory,
        displayName: activityType.displayName,
        customerPrice: activityType.customerPrice,
        custom: activityType.custom,
       
        internal: activityType.internal,
        needsProvider: activityType.needsProvider || activityType.internal === false,
        provider: '',
        providerPrice: 0,

        status: ActivityStatus.GuestConfirmed.name,
        statusCode: ActivityStatus.GuestConfirmed.code,

        isFree: false,
        assignedTo: null,

        dishes: [], // only not null when ordering meals, null for all other activities

        // important for Luxon Date time to reset to null, not empty string
        startingAt: null,
        startingTime: null,
        status: "guest confirmed",
        comments:'',
    };

    if(!requiresPeerReview(activityType)) {;
        activity.reviewer = "N/A";
        activity.reviewedAt = "N/A";
    } else {
        activity.reviewer = null;
        activity.reviewedAt = null;
    }

    return activity;
}

/**
 * @returns all activity categories
 */
export async function getCategories() {
    const types = await activityDao.getTypes();
    const categories = types.map((type) => type.category);
    const uniqueCategories = new Set(categories);
    const uniqueCategoriesArray = Array.from(uniqueCategories)
    return uniqueCategoriesArray;
}

/**
 * @param {*} booking object
 * @param {*} filterOptions = {
 *      category=transport|yoga|etc.., 
 *      subCategory=from-airport|to-ubud|etc,
 *      after (date), 
 *      before (date),
 *      assignedTo=Dewa, Made, (or empty string), etc...
 *      hasProvider=false|true
 * }
 * @returns activities array, ordered by date (oldest first)
 */
export async function get(booking, filterOptions = {}, onError) {
    if (!booking) return [];
    const activities = await activityDao.getBookingActivities(booking.id, filterOptions, onError);
    const enhancedActivities = enhanceActivities(activities);
    return enhancedActivities;
}

/**
 * Get an activities collection which is updated live as updates come in from other users
 * @param {*} booking the customer object. If null, get activities from all users
 * @param {*} setDocs, the setter callback, in which to save the updating DB documents 
 * @param {*} filterOptions 
 * @param {*} onError 
 */
export function subscribe(booking, setDocs, filterOptions = {}, onError) {
    if (booking) {
        return activityDao.subscribe(booking.id, setDocs, filterOptions, onError);
    } else {
        return activityDao.subscribeAll(setDocs, filterOptions, onError);
    }
}

/**
 * @param {*} filterOptions same as get() above
 * @returns all activities across all bookings, ordered by date (oldest first), from today onwards
 */
export async function getAll(filterOptions = {}, onError) {
    const activities = await activityDao.getAllActivities(filterOptions, onError);
    const enhancedActivities = enhanceActivities(activities);
    return enhancedActivities;
}

/**
 * @param {*} activities one object or an array of activity objects
 * @returns enhanced/enriched activity data, needed to properly display them to the user
 */
export function enhanceActivities(activities) {
    const enhance = (activity) => {
        if (!activity) return;
        if (utils.exists(activity, "createdAt_ddMMM_HHmm")) return activity; // has already been enhanced

        const newActivity = utils.deepCopy(activity);
        try {
            // Date time stored in timestamp format in database. Convert to Luxon Date time to display correct time zone 
            if (!utils.isEmpty(activity.startingAt)) {
                newActivity.startingAt = utils.toDateTime(activity.startingAt);
                newActivity.startingAt_ddMMM = utils.to_ddMMM(activity.startingAt);
                newActivity.startingAt_ddMMM_HHmm = utils.to_ddMMM_HHmm(activity.startingAt);
            }

            if (!utils.isEmpty(activity.startingTime)) {
                newActivity.startingTime = utils.toDateTime(activity.startingTime);
                newActivity.startingAt_HHmm = utils.to_HHmm(activity.startingTime);
            } else {
                newActivity.startingTime = null;
                newActivity.startingAt_HHmm = "Time\nTBD";
            }

            // Custom activities might already have a display name given. If not, create one here
            if (utils.isEmpty(activity.displayName)) {
                newActivity.displayName = `${activity.category.replace(/-/g, " ")}: ${activity.subCategory.replace(/-/g, " ")}`;
            }
            newActivity.displayName = utils.capitalizeWords(activity.displayName);

            if (activity.custom === true) {
                newActivity.subCategory = `Custom: ${activity.displayName}`;
            }

            // if(utils.isEmpty(activity.name)) {
            //     const booking = !booking ? await getParent(activity) : booking;
            //     newActivity.name = booking ? booking.name : null;
            // }

            newActivity.createdAt_ddMMM_HHmm = utils.to_ddMMM_HHmm(activity.createdAt);
            newActivity.updatedAt_ddMMM_HHmm = utils.to_ddMMM_HHmm(activity.updatedAt);
        } catch (e) {
            throw new Error(`Data failure for activity ${activity.id}: ${e.message}`);
        }

        return newActivity;
    }

    activities = Array.isArray(activities)
        ? activities.map(enhance)
        : enhance(activities);

    return activities;
}

/**
 * 
 * @param {*} booking object 
 * @param {*} activityId 
 * @returns the activity object or null if it wasn't found
 */
export async function getOne(booking, activityId) {
    const activity = await activityDao.getOne(booking.id, activityId);
    const enhancedActivity = enhanceActivities(activity);
    return enhancedActivity;
}

export async function getOneActivity(activityId, onError) {
    const activity = await activityDao.getOneFromSubCollection(activityId, onError);
    const enhancedActivity = enhanceActivities(activity);
    return enhancedActivity;
}

/**
 * @param {*} bookingId 
 * @param {*} activityData = {
 *      category: "transport",
 *      subCategory: "from-airport",
 *      date: new Date(2025, 11, 10),
 *      isFree: false,
 *      time: "07:00",
 *      customerPrice: 500,
 *      status: "pending guest confirmation",
 *      comments: "They have 5 bags with them",
 *      assignedTo: "", // staff member taking care of the activity
 *      provider: "" // The driver or masseuse
 *  }
 * @returns activityId if successful, otherwise false
 */
export async function add(booking, activityData, onError, writes = []) {
    const commit = decideCommit(writes);

    const activity = mapObject(activityData);
    activity.assigneeAccept = false;

    activity.bookingId = booking.id;
    activity.name = booking.name;
    activity.house = booking.house;

    // Can't do this in mapObject, because it's also used for updates
    if (!utils.exists(activity, "isFree")) activity.isFree = false;

    const activityId = makeId(activity.startingAt, activity.house, activity.subCategory);
    const result = await activityDao.add(booking.id, activityId, activity, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    const enhancedRecord = enhanceActivities(result);
    return enhancedRecord;
}

/**
 * Assigns a personnel to an activity in a booking
 * @param {*} bookingId ID from the bookings collection
 * @param {*} activityId ID from the activities collection, inside a booking document
 * @param {*} personnelId ID from the personnel collection
 * @returns true if update successful, otherwise false
 */
export async function assignProvider(bookingId, activityId, personnelId, onError, writes = []) {
    const commit = decideCommit(writes);

    const dataUpdate = { provider: personnelId };
    const result = await update(bookingId, activityId, dataUpdate, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function getProviders(category, subCategory) {
    const providers = await activityDao.getProviders(category, subCategory);
    return providers;
}

export async function getStatusLogs(booking, activity, onError) {
    return await activityDao.getStatusLog(booking.id, activity.id, onError);
}

async function addStatusLog(booking, activity, newStatus, onError, writes) {
    const commit = decideCommit(writes);

    const statusInfo = ActivityStatus.instance(newStatus);

    const statusLog = {
        name: newStatus,
        code: statusInfo ? statusInfo.code : -1,
    };

    const statusUpdateResult = await activityDao.addStatusLog(booking.id, activity.id, statusLog, onError, writes);
    if (statusUpdateResult === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return statusLog;
}

export async function setActivityStatus(booking, activity, newStatus, onError, writes = []) {
    const commit = decideCommit(writes);

    const statusLog = await addStatusLog(booking, activity, newStatus, onError, writes);

    const updatedData = { status: newStatus, statusCode: statusLog.code };
    const result = await update(booking, activity, updatedData, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

/**
 * Assigns a staff to an activity of a booking, making sure someone is responsible for a good activity execution
 * @param {*} bookingId ID from the bookings collection
 * @param {*} activityId ID from the activities collection, inside a booking document
 * @param {*} userId ID of the staff (i.e. app users)
 * @returns true if update successful, otherwise false
 */
export async function assignStaff(bookingId, activityId, userId, onError, writes = []) {
    const commit = decideCommit(writes);

    const dataUpdate = { assignTo: userId, changeDescription: null };
    const result = await update(bookingId, activityId, dataUpdate, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function changeAssigneeStatus(accept, booking, activity, onError, writes = []) {
    const commit = decideCommit(writes);

    const updateStatusResult = await addStatusLog(booking, activity, accept ? "staff confirmed" : "staff not confirmed", onError, writes);
    if(updateStatusResult === false) return false;

    const dataUpdate = {
        assigneeAccept: accept,
        changeDescription: null,
    };

    const result = await update(booking, activity, dataUpdate, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function update(booking, activity, activityUpdateData, onError, writes = []) {
    const commit = decideCommit(writes);

    let activityUpdate = mapObject(activityUpdateData, true);

    // When changing assignee 
    if (utils.exists(activityUpdate, "assignedTo") && utils.isString(activityUpdate.assignedTo) && activity.assignedTo !== activityUpdate.assignedTo) {
        activityUpdate.assigneeAccept = false;
        activityUpdate.changeDescription = null;
    }

    // Don't try to update booking name or house
    if (utils.exists(activityUpdate, "name")) {
        delete activityUpdate.name;
    }
    if (utils.exists(activityUpdate, "house")) {
        delete activityUpdate.house;
    }

    const result = await activityDao.update(activity.bookingId, activity.id, activityUpdate, true, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    const enhancedResult = enhanceActivities(result);
    return enhancedResult;
}

export function getActivityPhotoFilePath(activity) {
    if (!activity) return "";
    const activityDate = utils.to_yyMMM(activity.startingAt, "-");
    const filePath = `activities/photos/${activityDate}/${activity.id}`;
    return filePath;
}

export async function getPhotos(activity, onError) {
    return await activityDao.getPhotos(activity.bookingId, activity.id, onError);
}

export async function removePhoto(photo, onError, writes = []) {
    const commit = decideCommit(writes);

    const removeFileResult = await storageDao.removeFile(photo.fileName, onError);
    if (removeFileResult === false) return false;

    const activity = await getParent(photo);
    if (!activity) return false;

    const booking = await getParent(activity);
    if (!booking) return false;

    const result = await activityDao.removePhoto(booking.id, activity.id, photo.id, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

async function removePhotos(activity, onError, writes = []) {
    const commit = decideCommit(writes);

    const photos = await getPhotos(activity, onError);
    for (const photo of photos) {
        const removePhotoResult = await removePhoto(photo, onError, writes);
        if (removePhotoResult === false) return false;
    }

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return true;
}

export async function uploadPhoto(activity, fileData, onError, writes = []) {
    const commit = decideCommit(writes);

    if (fileData.downloadUrl === false) {
        return;
    }
    const id = `activity-photo-${Date.now()}`;
    const data = {
        fileName: fileData.filename,
        url: fileData.url,
        activityId: activity.id,
    };

    const result = await activityDao.addPhoto(activity.bookingId, activity.id, id, data, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function remove(activity, onError, writes = []) {
    const commit = decideCommit(writes);

    const removePhotosResult = await removePhotos(activity, onError, writes);
    if (removePhotosResult === false) return false;

    // If activity is checkin-prep, housekeeping or checkout, if will have resulted minibar counts
    const removeMinibarCountsResult = await removeMinibarCounts(activity, onError, writes);
    if (removeMinibarCountsResult === false) return false;

    const result = await activityDao.remove(activity.bookingId, activity.id, onError, writes);
    if (result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export function makeId(startingAt, house, subCategory) {
    const houseShort = house.trim().toLowerCase() === "harmony hill" ? "hh" : "jn";
    startingAt = utils.to_YYMMdd(startingAt);
    subCategory = subCategory.trim().toLowerCase().replace(/ /g, '-');
    return `${startingAt}-${houseShort}-${subCategory}-${Date.now()}`;
}

function mapObject(data) {
    let activity = {};

    if (utils.isString(data?.category)) activity.category = data.category;
    if (utils.isString(data?.subCategory)) activity.subCategory = data.subCategory;
    if (utils.isString(data?.comments)) activity.comments = data.comments;
    if (utils.isString(data?.displayName)) activity.displayName = data.displayName;

    // startingAt might be null if activity is still unscheduled
    if (utils.exists(data, "startingAt")) {
        activity.startingAt = utils.isDate(data?.startingAt) ? utils.toFireStoreTime(data.startingAt) : null;
    }

    // Date is obligatory, but time might be set later, so startingTime might be null now
    if (utils.exists(data, "startingTime")) {
        activity.startingTime = utils.isDate(data?.startingTime) ? utils.toFireStoreTime(data.startingTime) : null;
    }

    if (utils.isAmount(data?.customerPrice)) activity.customerPrice = data.customerPrice;

    if (utils.exists(data, "isFree")) {
        activity.isFree = typeof data?.isFree === "boolean" ? data.isFree : false;
    }

    if (utils.exists(data, "needsProvider") && !utils.isEmpty(data.needsProvider)) {
        activity.needsProvider = data.needsProvider;
        if (data.needsProvider === true) {
            if (utils.isString(data?.provider)) activity.provider = data.provider;
            if (utils.isAmount(data?.providerPrice)) activity.providerPrice = data.providerPrice;
        } else {
            activity.provider = null;
            activity.providerPrice = null;
        }
    } else {
        if (utils.isString(data?.provider)) activity.provider = data.provider;
        if (utils.isAmount(data?.providerPrice)) activity.providerPrice = data.providerPrice;
    }

    if (utils.exists(data, "status")) {
        activity.status = utils.isString(data?.status) ? data.status.trim().toLowerCase() : "pending guest confirmation";
    }

    if (utils.exists(data, "statusCode")) {
        activity.statusCode = utils.isNumber(data?.statusCode) ? data.statusCode : 0;
    }

    if (utils.isString(data?.assignedTo)) activity.assignedTo = data.assignedTo;
    if (utils.isBoolean(data?.assigneeAccept)) activity.assigneeAccept = data.assigneeAccept;

    if (utils.exists(data, "changeDescription")) {
        activity.changeDescription = data.changeDescription;
    }

    if (utils.exists(data, "reviewer")) {
        activity.reviewer = data.reviewer;
    }

    if (utils.exists(data, "reviewedAt")) {
        activity.reviewedAt = utils.isDate(data?.reviewedAt) ? utils.toFireStoreTime(data.reviewedAt) : data.reviewedAt;
    }

    return activity;
}

export function validate(customer, data, isUpdate, onError, onWarning) {
    let warning = false;
    try {
        if (utils.isEmpty(data)) {
            onError("Fill in all required fields to submit");
            return false;
        }

        if (utils.isEmpty(data.displayName)) {
            onError(`Fill the name`);
        }

        if (utils.isEmpty(data.startingAt)) {
            warning = true;
            onWarning("Activity date not set");
        }

        if (data.startingAt && data.startingAt.startOf('day') < customer.checkInAt.startOf('day')) {
            warning = true;
            onWarning(`Beware! Activity date is before checkin date ${utils.to_ddMMM(customer.checkInAt)}`);
            //return false; // We will allow this as there are exceptions, but display a warning
        }

        if (data.startingAt && data.startingAt.startOf('day') > customer.checkOutAt.startOf('day')) {
            warning = true;
            onWarning(`Beware! Activity date is after checkout date ${utils.to_ddMMM(customer.checkOutAt)}`);
            //return false; // We will allow this as there are exceptions, but display a warning
        }

        if (!warning) {
            onWarning(null);
        }

        if (ActivityStatus.PendingGuestConfirmation.equals(data.status) && !utils.isEmpty(data.provider)) {
            onError(`Don't book a provider before the guest has confirmed`);
            return false;
        }

        if (utils.isEmpty(data.reviewer)) {
            return onError(`Select a team member to review your input`);
        }
    } catch (e) {
        onError(`Unexpected error in activity form: ${e.message}`);
        return true;  // A bug shouldn't prevent you from submitting an activity
    }

    onError(null);

    return true;
}

export function canPeerReview(activity, status) {
    // If status is started or higher, no use reviewing anymore
    // if(ActivityStatus.Started.lesserThanOrEqual(activity.status)) {
    //     return false;
    // }
    if(utils.isEmpty(activity.reviewedAt)) {
        return true;
    }

    return false;
}

export async function peerReview(booking, activity, onError, writes = []) {
    const commit = decideCommit(writes);

    const updateStatusResult = await addStatusLog(booking, activity, "reviewed", onError, writes);
    if(updateStatusResult === false) return false;

    const dataUpdate = {
        reviewedAt : utils.now(),
    };

    const updateResult = await update(booking, activity, dataUpdate, onError, writes);
    if(updateResult === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return updateResult;
}

export function requiresPeerReview(activity) {
   return activity.category === "meal" || activity.customerPrice !== 0 || activity.internal === false;
}

export function needsReview(activity, changeRecord) {
    if(!requiresPeerReview(activity)) {
        if(changeRecord?.customerPrice) {
            return true;
        }
        return false;
    }

    const requringReviewKeys = ["dishes", "customerPrice"];
    for(const key of requringReviewKeys) {
        if(changeRecord[key]) {
            return true;
        }
    }
}

/**
 * If the activity data changes, in a way that the assignee needs to be aware of, make the assignee accept the task again
 * @param {} oldData 
 * @param {*} newData 
 * @returns 
 */
export function getChangeDescription(oldData, newData) {
    let changeDescription = [];

    if (utils.exists(oldData, "changeDescription") && !utils.isEmpty(oldData.changeDescription) && Array.isArray(oldData.changeDescription)) {
        changeDescription = oldData.changeDescription;
    }

    if (!utils.dateIsSame(oldData.startingAt, newData.startingAt)) {
        changeDescription.push(`New start date: from ${utils.to_yyMMddHHmm(oldData.startingAt, "/")} to ${utils.to_yyMMddHHmm(newData.startingAt, "/")}`);
    }

    if (oldData.provider !== newData.provider) {
        changeDescription.push(`New provider: from ${oldData.provider} to ${newData.provider}`);
    }

    if (oldData.comments !== newData.comments) {
        changeDescription.push(`Comments update: from ${oldData.comments} to ${newData.comments}`);
    }

    if (!utils.isEmpty(newData?.dishes)) {
        for (const newDish of newData.dishes) {
            const oldDish = oldData.dishes.find((dish) => dish.name === newDish.name);
            if (!oldDish) {
                changeDescription.push(`New dish added: ${newDish.quantity}x ${newDish.name}`);
            }
            else if (oldDish.quantity !== newDish.quantity) {
                changeDescription.push(`Dish amount for "${newDish.name}" changed, from ${oldDish.quantity}x to ${newDish.quantity}x`);
            }
        }
    }
    return changeDescription;
}

export async function getAlert(activity, currentStatus, onError) {
    const alert = (category = Alert.NONE, message = "") => {
        return { "category": category, "message": (utils.isEmpty(message) ? category : message) };
    };

    const activityInfo = await getActivityType(activity);

    try {
        if (activity == null) return alert();
        if (activityInfo == null) return alert();

        // Haven't started yet, and past startingTime ==> Overdue
        if (ActivityStatus.Started.greaterThan(currentStatus) && utils.isPast(activity.startingTime)) {
            return alert(Alert.OVERDUE, "Activity should have been started already!");
        }

        const timeLeft = activity.startingAt ? activity.startingAt.diff(utils.now(), ["hours"]) : 999;
        const hoursLeft = Math.floor(timeLeft.hours);
        const urgent = !utils.isEmpty(activityInfo.deadline1) && hoursLeft <= activityInfo.deadline1;
        const emergency = !utils.isEmpty(activityInfo.deadline2) && hoursLeft <= activityInfo.deadline2;

        if (ActivityStatus.PendingGuestConfirmation.equals(currentStatus)) {
            if (emergency) {
                return alert(Alert.EMERGENCY, "Confirm with guest immediately!");
            }

            if (urgent) {
                return alert(Alert.URGENT, "Confirm with guest");
            }
        }

        const needsProvider = activity.needsProvider === true && utils.isEmpty(activity.provider);
        if (needsProvider) {
            if (emergency) {
                return alert(Alert.EMERGENCY, "Book activity now!");
            }

            if (urgent) {
                return alert(Alert.URGENT, "Book activity!");
            }
        }

        const isLaterToday = utils.isToday(activity.startingAt) && utils.isPast(activity.startingAt);
        const isTodayOrTomorrow = utils.isTomorrow(activity.startingAt) || isLaterToday;
        if (isTodayOrTomorrow) {
            if (utils.isEmpty(activity.assignedTo)) {
                return alert(Alert.URGENT, "Assign task to someone");
            }
            const assignedNotYetAccepted = (!utils.exists(activity, "assigneeAccept") || activity.assigneeAccept === false);
            if (ActivityStatus.StaffNotConfirmed.equals(currentStatus) && assignedNotYetAccepted) {
                return alert(Alert.URGENT, "Accept the task");
            }
        }

        // Todo: use started status, when we have the ability to ask for photos via the app
        // if(!utils.isEmpty(activity.startingTime) && hoursLeft < 0) {
        //     if(currentStatus === Status.GOOD_TO_GO) {
        //         return alert(Alert.URGENT, "Did it start?");
        //     }
        // } 
    } catch (e) {
        onError(`(getAlert) Error in activity ${activity.displayName}: ${e.message}`);
    }

    return alert(Alert.NONE);
}

export async function getStatus(activity, onError) {
    if (activity == null) return ActivityStatus.None;

    if (ActivityStatus.Started.equals(activity.status)) {
        return ActivityStatus.Started;
    }

    if (ActivityStatus.Completed.equals(activity.status)) {
        const activityInfo = await getActivityType(activity);

        // Checking commissions and expenses only needed for external activities, with providers
        if (activityInfo.internal !== true) {
            const activityNeedsCommission = needsCommission(activity);
            const activityHasCommission = await hasCommission(activity, onError);
            if (activityNeedsCommission && !hasCommission) {
                return ActivityStatus.AwaitingCommission;
            } else if (!activityNeedsCommission && activityHasCommission) {
                return ActivityStatus.RemoveCommission;
            }

            const activityNeedsExpense = needsExpense(activity);
            const activityHasExpense = await hasExpense(activity, onError);
            if (activityNeedsExpense && !activityHasExpense) {
                return ActivityStatus.AwaitingExpense;
            } else if (!activityNeedsExpense && activityHasExpense) {
                return ActivityStatus.RemoveExpense;
            }
        }

        return ActivityStatus.Completed;
    }

    if (ActivityStatus.PendingGuestConfirmation.equals(activity.status)) {
        return ActivityStatus.PendingGuestConfirmation;
    }

    // if(utils.isEmpty(activity.reviewedAt)) {
    //     const msg = activity.reviewer ? `by ${activity.reviewer}` : "";
    //     return ActivityStatus.AwaitingReview.withMessage(msg);
    // }

    if (activity.needsProvider === true && utils.isEmpty(activity.provider)) {
        return ActivityStatus.BookProvider;
    }

    if (utils.isEmpty(activity.assignedTo)) {
        if (utils.isBeforeToday(activity.startingAt)) {
            return ActivityStatus.AssignStaff.withMessage("Staff assignment overdue!");
            // If activity is today, assigning staff
        } else if (utils.isToday(activity.startingAt)) {
            return ActivityStatus.AssignStaff;
            // Start assigning staff after 17:00 the day before the activity
        } else if (utils.isTomorrow(activity.startingAt)) {
            const todayAtFivePm = utils.today().set({ hour: 17 });
            if (utils.isPast(todayAtFivePm)) {
                return ActivityStatus.AssignStaff;
            }
        }
    }

    if (utils.isEmpty(activity.startingTime)) {
        return ActivityStatus.DetailsMissing.withMessage("Set starting time");
    }

    if (activity.isFree === false && utils.isEmpty(activity.customerPrice)) {
        return ActivityStatus.DetailsMissing.withMessage("Provide customer price");
    }

    if (activity.needsProvider === true && utils.isEmpty(activity.providerPrice)) {
        return ActivityStatus.DetailsMissing.withMessage("Provide provider price");
    }

    if (activity.assigneeAccept !== true) {
        if (utils.isTomorrow(activity.startingAt) || utils.isToday(activity.startingAt)) {
            return ActivityStatus.StaffNotConfirmed;
        }
    }

    if (ActivityStatus.GuestConfirmed.equals(activity.status)) {
        return ActivityStatus.GoodToGo;
    } 

    return ActivityStatus.None;
}

export async function hasExpense(activity, onError) {
    const expenses = await getExpense({ activityId: activity.id }, onError);
    const existingExpense = expenses.length > 0 ? expenses[0] : null;
    return existingExpense !== null;
}

export async function hasCommission(activity, onError) {
    const commissions = await getIncome({ activityId: activity.id }, onError);
    const existingCommission = commissions.length > 0 ? commissions[0] : null;
    return existingCommission !== null;
}

export function needsCommission(activity) {
    const providerPriceExists = utils.isNumber(activity.providerPrice) && activity.providerPrice > 0;
    const isPast = utils.isPast(activity.startingAt);
    const needsCommission = providerPriceExists && isPast;
    return needsCommission;
}

export function needsExpense(activity) {
    const providerPriceExists = utils.isNumber(activity.providerPrice) && activity.providerPrice > 0;
    const isPast = utils.isPast(activity.startingAt);
    const needsExpenseNow = providerPriceExists && isPast;
    return needsExpenseNow;
}

export async function toArrays(filters, onProgress, onError) {
    const documents = await getAll(filters, onError);

    const headers = [
        "startingAt",
        "displayName",
        "name", // guest name
        "isFree",
        "status",
        "house",
        "customerPrice",
        "provider",
        "providerPrice",
        "id",
    ];

    let rows = [headers];

    for (const document of documents) {
        if(!utils.isEmpty(document.deletedAt)) continue;

        let values = [];
        for (const header of headers) {
            values.push((utils.exists(document, header) ? document[header] : "-"))
        }

        rows.push(values);
    }

    return rows;
}

export function requiresMinibarCount(activity, minibarCount) {
    if (minibarCount !== null) return false;
    if (activity.subCategory === "checkin-prep") return true;
    if (activity.subCategory === "housekeeping") return true;
    if (activity.subCategory === "checkout") return true;
    return false;
}

export function canAddPhotos(activity, status) {
    const isCompleted = ActivityStatus.Completed.equals(status);
    if (isCompleted) return false;

    const isStarted = ActivityStatus.Started.equals(status);
    if (isStarted) return true;

    const isGoodToGo = ActivityStatus.GoodToGo.equals(status);
    if (!isGoodToGo) return false;

    // If it's already past the 'Started' stage, we can go from 'Good To Go' to 'Completed', if required photos has been uploaded
    const now = utils.now();
    const minutesLeft = activity.startingAt ? activity.startingAt.diff(now, 'minutes').minutes : 9999;
    const tooLateToStart = minutesLeft < -60;

    return tooLateToStart && isGoodToGo;
}

export function canReopenActivity(activity, status) {
    const isCompleted = ActivityStatus.Completed.equals(status);
    if (!isCompleted) return false;

    if (!utils.isToday(activity.startingAt)) return false;

    return true;
}

export function canStartActivity(activity, status) {
    // if(utils.isEmpty(activity.reviewedAt)) return false;

    const isGoodToGo = ActivityStatus.GoodToGo.equals(status);
    if (!isGoodToGo) {
        return false;
    }

    return utils.isToday(activity.startingAt);
}

export function canCompleteActivity(activity, status, stillRequirePhotos, minibarCount) {
    if (!activity.startingAt) return false;
    // if(utils.isEmpty(activity.reviewedAt)) {
    //     // for activities that are already started, no need to review
    //     if(!activity.startingAt) return false; 
    // }

    const activityRequiresMinibarCount = requiresMinibarCount(activity, minibarCount);
    if (activityRequiresMinibarCount) {
        return false;
    }

    if (stillRequirePhotos) {
        return false;
    }

    const isGoodToGo = ActivityStatus.GoodToGo.equals(status);
    const isStarted = ActivityStatus.Started.equals(status);
    const canStillStart = canStartActivity(status);

    // Cannot Complete 15 minutes before the activity is scheduled to start
    const now = utils.now();
    const minutesLeft = activity.startingAt.diff(now, 'minutes').minutes;
    if (minutesLeft > 15) {
        return false;
    }

    // If photos are required, see that they've been uploaded
    if (isStarted) {
        return true;
    } else if (!isStarted && canStillStart) {
        return false;
    } else if (isGoodToGo) {
        return true;
    }

    return false;
}
