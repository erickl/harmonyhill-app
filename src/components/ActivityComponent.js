import React, { useState, useEffect } from 'react';
import * as activityService from "../services/activityService.js";
import * as utils from "../utils.js";
import * as mealService from "../services/mealService.js";
import * as minibarService from "../services/minibarService.js";
import * as inventoryService from "../services/inventoryService.js";
import * as logsService from "../services/logsService.js";
import "./ActivityComponent.css";
import Spinner from './Spinner.js';
import { getParent } from "../daos/dao.js";
import * as userService from "../services/userService.js";
import { Pencil, Trash2, Candy, UserCheck, UserRoundSearch, ForkKnife, Car, SquareActivity } from 'lucide-react';
import DishesSummaryComponent from './DishesSummaryComponent.js';
import StatusCircle from './StatusCircle.js';
import StatusAwaitingReviewIcon from "./StatusAwaitingReviewIcon.js";
import AlertCircle from './AlertCircle.js';
import { useToast } from "../context/ToastContext.js";
import { useSuccessNotification } from "../context/SuccessContext.js";
import { useConfirmationModal } from '../context/ConfirmationContext.js';
import { useMinibarTableModal } from '../context/MinibarTableContext.js';
import { useUserPermissions } from "../context/UserPermissionsContext.js";
import { useGenericModal } from '../context/GenericContext.js';
import MetaInfo from './MetaInfo.js';
import PhotoUploadButton from "./PhotoUploadButton.js";
import TaskAcceptButton from "./TaskAcceptButton.js";
import TaskAssigneeComponent from './TaskAssigneeComponent.js';
import * as ActivityStatus from "../models/ActivityStatus.js";
import * as issueService from "../services/issueService.js";
import IssueFlagButton from './IssueFlagButton.js';
import { Alert } from "../models/Alert.js";
import { motion } from "framer-motion";
import BookingComponent from "./BookingComponent.js";

export default function ActivityComponent({ inputCustomer, activity, onChange, context, onDelete }) {
    const [customer, setCustomer] = useState(null);
    const [showCustomerInfo, setShowCustomerInfo] = useState(false);
    const [activityInfo, setActivityInfo] = useState(null);
    const [loadingExpandedActivity, setLoadingExpandedActivity] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [dishes, setDishes] = useState([]);
    const [dishesPrice, setDishesPrice] = useState(null);
    const [status, setStatus] = useState(null);
    const [alert, setAlert] = useState(null);
    const [minuteTicker, setMinuteTicker] = useState(0);
    const [stillRequirePhotos, setStillRequirePhotos] = useState(false);
    const [minibarCount, setMinibarCount] = useState(null);
    const [photos, setPhotos] = useState([]);
    const [issue, setIssue] = useState(null);
    const [issueComment, setIssueComment] = useState(null);
    const [statusLogs, setStatusLogs] = useState([]);

    const { onError, onInfo } = useToast();
    const { onSuccess } = useSuccessNotification();
    const { onConfirm } = useConfirmationModal();
    const { onDisplayMinibarTable } = useMinibarTableModal();
    const { user, permissions } = useUserPermissions();
    const { onDisplayPopup } = useGenericModal();

    const houseShortName = activity ? (activity.house?.toLowerCase() === "harmony hill" ? "HH" : "JN") : "?";
    const countMinibarNow = minibarCount === null && activity && ActivityStatus.Started.equals(activity.status) && utils.isToday(activity.startingAt);
    const minibarCountAnimation = countMinibarNow ? { scale: [1, 1.1, 1], opacity: [1, 0.5, 1] } : {};
    const minibarCountTransition = countMinibarNow ? { duration: 1.5, ease: "easeInOut", repeat: Infinity } : {};

    const reviewButtonAnimation = { scale: [1, 1.1, 1], opacity: [1, 0.5, 1] };

    const getAndSetActivityInfo = async () => {
        if (!activity) return null;

        let thisActivityInfo = activityInfo;
        if (!thisActivityInfo) {
            thisActivityInfo = await activityService.getActivityType(activity);
            setActivityInfo(thisActivityInfo);
        }

        return thisActivityInfo;
    };

    const onSubmitIssueInput = async (recordToFlag, data) => {
        const result = await issueService.add(recordToFlag, data.status, data.comment, onError);
        if (result !== false) {
            onSuccess();
        }
        return result;
    }

    // Calculates status for the activity header (un-expanded activity component)
    const calculateActivityStatus = async (newStatus = null) => {
        if (!activity) return;

        let thisActivityInfo = await getAndSetActivityInfo();

        if (!newStatus) {
            newStatus = await activityService.getStatus(activity, onError);
        }
        setStatus(newStatus);

        const currentAlert = await activityService.getAlert(activity, newStatus, onError);
        setAlert(currentAlert);

        return { activityInfo: thisActivityInfo, status: newStatus, alert: currentAlert };
    }

    const handleSetActivityStatusManually = async (newStatus) => {
        if (newStatus == null) return;

        let confirmationText = `Set activity status to ${newStatus.name}?`;
        const minutesLeft = activity.startingAt.diff(utils.now(), 'minutes').minutes;

        if (ActivityStatus.Started.equals(newStatus)) {
            if (minutesLeft > 30) {
                confirmationText = `Are you sure you want set activity status to ${newStatus.name} already? It's still a bit early?`;
            }
        }

        onConfirm(confirmationText, async () => {
            const result = await activityService.setActivityStatus(customer, activity, newStatus.name, onError);
            if (result === false) return false;

            const updatedActivity = {
                ...(activity || {}),
                ...result
            };
            const updateActivityListResult = onChange(updatedActivity);
            if (updateActivityListResult === false) return false;

            return onSuccess();
        });
    }

    const handlePeerReview = () => {
        if(user.name === activity.createdBy) {
            return onInfo(`Activity creator can't review`, " ");
        }

        onConfirm("Have you double checked the guest order?", async () => {
            const updatedActivityResult = await activityService.peerReview(customer, activity, onError);
            if(updatedActivityResult === false) return false;
            
            calculateActivityStatus();
            onChange(updatedActivityResult);
            return onSuccess();
        });
    }

    const handleAssigneeStatusChange = async (accept) => {
        const result = await activityService.changeAssigneeStatus(accept, customer, activity, onError);
        if (result === false) return false;

        const updatedActivity = {
            ...(activity || {}),
            ...result
        };

        const updateActivityListResult = onChange(updatedActivity);
        if (updateActivityListResult === false) return false;

        return onSuccess();
    }

    const onSubmitStockCount = async (stockCountList) => {
        const inventory = {
            items: stockCountList,
            activityId: activity.id,
            bookingId: customer.id,
        };

        if (activity.subCategory === "checkin-prep") inventory.type = "start";
        if (activity.subCategory === "housekeeping") inventory.type = "refill";
        if (activity.subCategory === "checkout") inventory.type = "end";

        const result = await minibarService.addOrEdit(activity, inventory, onError);
        if (result !== false) {
            if (result.minibarMeal) {
                const updateActivityListResult = onChange(result.minibarMeal);
                if (updateActivityListResult === false) return false;
            }
            setMinibarCount(inventory.items);
            onSuccess();
        }

        return result;
    }

    const onDisplayMinibarCount = async () => {
        //const stockList = await minibarService.getSelection(onError);
        const stockList = await inventoryService.get({ type: "minibar" });

        if (stockList === false) return false;
        const houseShortLowerCase = houseShortName.toLowerCase();

        const stockListItems = stockList.reduce((map, stockListItem) => {
            const minStockLevel = utils.exists(stockListItem, "minimumStock") &&
                utils.exists(stockListItem.minimumStock, houseShortLowerCase) ?
                stockListItem.minimumStock[houseShortLowerCase] : 0;
            let data = {
                id: stockListItem.id,
                name: stockListItem.name,
                count: activity.subCategory === "checkout" ? null : 0,
                reserved: 0,
                total: 0,
                minStock: minStockLevel,
            };

            if (minibarCount && utils.exists(minibarCount, stockListItem.name)) {
                const counts = minibarCount[stockListItem.name];
                data = { ...data, ...counts }
            }

            map[stockListItem.name] = data;
            return map;
        }, {});

        const headers = ["name", "count"]; // "reserved"
        const values = Object.values(stockListItems);

        if (activity.subCategory !== "checkout") {
            headers.push("minimum stock", "total");
        }

        if (activity.subCategory !== "checkin-prep") {
            // Get total provided items up until this current activity
            const totalProvided = await minibarService.getTotalProvided(customer, activity.startingAt, onError);
            headers.push("provided");
            for (let i = 0; i < values.length; i++) {
                const row = values[i];
                values[i].provided = utils.exists(totalProvided, row.name) ? totalProvided[row.name] : 0;
            }
        }

        // If this is a checkout activity, and there's an existing minibar count, we can calculate the minibar sale
        if (activity.subCategory === "checkout" && minibarCount !== null) {
            headers.push("sold");
            for (let i = 0; i < values.length; i++) {
                const row = values[i];
                values[i].sold = row.provided - row.count;
            }
        }

        onDisplayMinibarTable("Minibar Count", activity, headers, stockListItems, onSubmitStockCount);
    }

    const onUploadPhoto = async (fileData) => {
        const photoRecord = await activityService.uploadPhoto(activity, fileData, onError);
        if (photoRecord !== false) {
            setStillRequirePhotos(false);
        }
        return photoRecord
    }

    const handleActivityClick = async () => {
        setLoadingExpandedActivity(true);
        await loadExpandedActivityInfo(!expanded);
        setExpanded(!expanded);
        setLoadingExpandedActivity(false);
    }

    const getLastStatus = () => {
        if (utils.isEmpty(statusLogs)) {
            return null;
        }

        const lastStatus = statusLogs[statusLogs.length - 1];
        if (lastStatus) {
            const statusName = utils.capitalizeWords(lastStatus.name);
            const statusDate = utils.to_HHmm(lastStatus.createdAt);
            const updatedBy = utils.capitalizeWords(lastStatus.createdBy);
            return `${statusName} ${statusDate} by ${updatedBy}`;
        }

        return null;
    }

    const displayStatusLogs = async () => {
        let statusLogs_ = statusLogs;
        if (utils.isEmpty(statusLogs_)) {
            statusLogs_ = await logsService.getStatusLogs(activity, onError);
            if (statusLogs_ === false) statusLogs_ = [];
        }

        const builtLogs = statusLogs_.map((log) => {
            return <div>
                {`${utils.capitalizeWords(log.name)}, ${log.createdBy}, ${utils.to_ddMMM_HHmm(log.createdAt)}`}
            </div>
        });

        onDisplayPopup("Status Logs", builtLogs);
    }

    const loadExpandedActivityInfo = async (isExpanded) => {
        if (!activity) return;

        if (isExpanded) {
            // Check if photos already exist, and get their download URLs
            const activityPhotos = await activityService.getPhotos(activity, onError);
            setPhotos(activityPhotos);

            if (activityInfo) {
                setStillRequirePhotos(activityInfo.photosRequired && activityPhotos.length === 0);
            }

            if (activity.category === "meal") {
                // If this list is displayed for all customers, get the customer for each activity 
                let bookingId = activity.bookingId;
                if (utils.isEmpty(bookingId)) {
                    const mealCustomer = customer ? customer : await getParent(activity);
                    bookingId = utils.isEmpty(mealCustomer) ? "missing" : mealCustomer.id;
                }

                const dishes = await mealService.getMealDishes(bookingId, activity.id, {}, onError);
                const dishesPrice = dishes.reduce((sum, dish) => sum + (dish.isFree === true ? 0 : dish.customerPrice * dish.quantity), 0);
                setDishesPrice(dishesPrice);
                setDishes(dishes);
            }

            const statusLogs = customer ? await logsService.getStatusLogs(activity, onError) : false;
            if (statusLogs !== false) {
                setStatusLogs(statusLogs);
            }

            if (activity.issue === "attention" || activity.issue === "pending_approval") {
                const issue_ = await issueService.getLastIssue(activity, onError);
                setIssue(issue_);

                const lastComment_ = await issueService.getLastComment(issue_, onError);
                setIssueComment(lastComment_);
            }
        }
    };

    useEffect(() => {
        setStillRequirePhotos(activityInfo && activityInfo.photosRequired && photos.length === 0)
    }, [photos]);

    useEffect(() => {
        calculateActivityStatus();

        // Reload the expanded activity info, in case it changed and already open, without changing the current expanded status
        loadExpandedActivityInfo(expanded);
        if (activity && Array.isArray(activity.dishes) && activity.dishes.length > 0) {
            setDishes(activity.dishes);
        }
    }, [activity, activityInfo, stillRequirePhotos, minuteTicker]);

    useEffect(() => {
        // Increment the ticker state every minute. Activity statuses changes depends on time
        // E.g. only possible to complete activity when it's past its deadline, counted in minutes
        const tick = () => {
            // Incrementing the ticker forces the component (and the other useEffect) to rerun
            setMinuteTicker(prev => prev + 1);
        };

        const intervalId = setInterval(tick, 60000); //60k ms = 1min

        const setInitialData = async () => {
            let activityCustomer = inputCustomer;
            if (!activityCustomer) {
                // This means, this component is used in the activity list for all customers. Thus each activity needs to display customer name
                setShowCustomerInfo(true);
                activityCustomer = await getParent(activity);
            }

            setCustomer(activityCustomer);

            const existingMinibarCount = await minibarService.get(activityCustomer, { "activityId": activity.id }, onError);
            setMinibarCount(existingMinibarCount && existingMinibarCount.length > 0 ? existingMinibarCount[0].items : null);
        }

        setInitialData();
        getAndSetActivityInfo();

        return () => {
            clearInterval(intervalId);
        }
    }, []);

    const showProvider = activity && activity.category !== "meal" && activity.internal !== true && !utils.isEmpty(activity.provider);
    const houseColor = houseShortName === "HH" ? "darkcyan" : "rgb(2, 65, 116)";

    if (!activity) {
        return <p>Loading...</p>;
    }

    const activityHasChanged = !utils.isEmpty(activity.changeDescription);

    const lastStatusMessage = getLastStatus();

    return (
        <div>
            <div className="activity-header" onClick={(e) => {
                e.stopPropagation();
                handleActivityClick();
            }}>
                <div className="activity-header-left">
                    <div className="activity-header-house" style={{ backgroundColor: houseColor }}>
                        {houseShortName}
                    </div>

                    <div className="activity-header-assignee">
                        <TaskAssigneeComponent
                            initialAssigneeName={activity.assignedTo}
                            initialAssigneeAccept={activity.assigneeAccept}
                            initialHasChanged={activityHasChanged}
                        />
                    </div>
                </div>

                <div className='activity-header-left-2'>
                    <div className="activity-header-icon">
                        {activity.category === "meal" ? (
                            <ForkKnife />
                        ) : activity.category === "transport" ? (
                           <Car size={35} />
                        ) : ( 
                            <SquareActivity /> 
                        )}
                    </div>
                    <div className="activity-header-time">
                        <span className="preserve-whitespaces">
                            {activity.startingAt_HHmm ? activity.startingAt_HHmm : "TBD"}
                        </span>
                    </div>
                </div>

                <div className="activity-header-right">
                    <div className="activity-header-right-upper">
                        <div className="activity-header-right-upper-1">
                            <div className="activity-header-name">
                                {activity.displayName}
                            </div>
                            <div className="activity-header-right-upper-date">
                                {utils.to_ddMMM(activity.startingAt)}
                            </div>
                        </div>
                        <div className="activity-header-right-upper-2">
                            <div className="activity-header-provider">
                                {activity.provider ? `By: ${activity.provider}` : ""}
                            </div>
                           
                            {showCustomerInfo === true && (
                                <div className="activity-header-guest">
                                    For: {activity.name}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="activity-header-right-lower">
                        {/* Older activities don't have reviewedAt, so keep explicit reviewedAt === null */}
                        {activity && activity.reviewedAt === null && (
                            <div className="activity-header-status">
                                <StatusAwaitingReviewIcon
                                    reviewer={activity.reviewer}
                                />
                            </div>
                        )}

                        {/* Display ongoing status of the activity */}
                        {status && (<div className="activity-header-status">
                            <StatusCircle
                                record={activity}
                                status={status}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    displayStatusLogs();
                                }}
                            />
                        </div>)}

                        {/* Display alert when something needs to be fixed urgently  */}
                        {alert && !utils.isEmpty(alert.category) && (
                            <div className="activity-header-status">
                                <AlertCircle
                                    status={alert.category}
                                />
                            </div>
                        )}
                    </div>
                </div>

                {/* Grey out the activity header to show it's completed */}
                {activity && ActivityStatus.Completed.lesserThanOrEqual(status) && (
                    <div className="activity-completed-overlay" />
                )}

                {/* Red out the activity header to show it's OVERDUE to be started/completed */}
                {alert && alert.category === Alert.OVERDUE && (
                    <motion.div
                        className="activity-delayed-overlay"
                        animate={{ scale: [1, 1, 1], opacity: [0.5, 0.1, 0.5] }}
                        transition={{ duration: 1.5, ease: "easeInOut", repeat: Infinity }}
                    />
                )}

            </div>

            {loadingExpandedActivity ? (
                <Spinner />
            ) : expanded ? (
                <div className="activity-details">
                    {issueComment && !utils.isEmpty(issueComment.comment) && (
                        <div style={{ color: "red" }}>
                            Issue: {issueComment.comment}
                        </div>
                    )}
                    {/* Older activities don't have reviewedAt, so keep explicit reviewedAt === null */}
                    {activity.reviewedAt === null && (
                        <p>
                            <span className="detail-label">Review: </span>
                            <span className="notice-badge">{`Awaiting review by ${activity.reviewer}`}</span>
                        </p>
                    )}
                    {status && !utils.isEmpty(status.message) && (
                        <p>
                            <span className="detail-label">Status: </span>
                            <span className="notice-badge">{utils.capitalizeWords(status.toString())}</span>
                        </p>
                    )}
                    {alert && !utils.isEmpty(alert.message) && (
                        <p>
                            <span className="detail-label">Alert: </span>
                            <span className="important-badge">{alert.message}</span>
                        </p>
                    )}
                    {activity.category === "meal" && customer && !utils.isEmpty(customer.dietaryRestrictions) && (
                        <p>
                            <span className="detail-label">Dietary restrictions: </span>
                            <span className="important-badge">{customer.dietaryRestrictions}</span>
                        </p>
                    )}

                    {activity.instructions && (
                        <p className="preserve-whitespaces">
                            <span className="detail-label">Instructions: </span>
                            {activity.instructions}
                        </p>
                    )}

                    {activity.comments && (
                        <p className="preserve-whitespaces">
                            <span className="detail-label">Comments: </span>
                            {activity.comments}
                        </p>
                    )}

                    {/* Check In activities might have special requests, customer info and promos copied from the booking object */}
                    {activity.specialRequests && (
                        <p className="preserve-whitespaces">
                            <span className="detail-label">Special Requests: </span>
                            <span className="important-badge">{activity.specialRequests}</span>
                        </p>
                    )}

                    {/* Check In activities might have special requests, customer info and promos copied from the booking object */}
                    {activity.promotions && (
                        <p className="preserve-whitespaces">
                            <span className="detail-label">Promotions: </span>
                            <span className="important-badge">{activity.promotions}</span>
                        </p>
                    )}

                    {/* Check In activities might have special requests, customer info and promos copied from the booking object */}
                    {activity.customerInfo && (
                        <p className="preserve-whitespaces">
                            <span className="detail-label">Customer Info: </span>
                            {activity.customerInfo}
                        </p>
                    )}

                    {/* Check In activities might have special requests, customer info and promos copied from the booking object */}
                    {activity.arrivalInfo && (
                        <p className="preserve-whitespaces">
                            <span className="detail-label">Arrival Info: </span>
                            {activity.arrivalInfo}
                        </p>
                    )}

                    {!utils.isEmpty(lastStatusMessage) && (
                        <p
                            onClick={displayStatusLogs}
                        >
                            <span className="detail-label">Status: </span> {lastStatusMessage}
                        </p>
                    )}

                    {showProvider && (<>
                        <p><span className="detail-label">Provider: </span> {activity.provider}</p>
                        {permissions.isManagerOrAdmin && (<p><span className="detail-label">Provider Price:</span> {utils.formatDisplayPrice(activity.providerPrice)}</p>)}
                    </>)}

                    {activity.isFree !== true && (<>
                        {activity.customerPrice !== 0 && (
                            <p>
                                <span className="detail-label">Customer Price: </span>
                                {utils.formatDisplayPrice(activity.customerPrice, true) ?? 0}
                            </p>
                        )}

                        {dishesPrice > 0 && (
                            <p>
                                <span className="detail-label">Dishes Total: </span>
                                {utils.formatDisplayPrice(dishesPrice, true) ?? 0}
                            </p>
                        )}
                    </>)}

                    {/* List dishes if the activity expanded is a meal */}
                    {activity.category === "meal" && (
                        <DishesSummaryComponent dishes={dishes} />
                    )}

                    {!utils.isEmpty(activity.changeDescription) && (
                        <div style={{ color: "red" }}>
                            <div className="preserve-whitespaces">
                                <span className="detail-label">Change:</span>
                                {activity.changeDescription.map((change) => {
                                    return (<p>• {change}</p>)
                                })}
                            </div>
                        </div>
                    )}

                    <div className="activity-component-footer">
                        
                        {utils.isEmpty(inputCustomer) && (
                            <div className="activity-component-footer-icon">
                                <UserRoundSearch 
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDisplayPopup(
                                            "", 
                                            <BookingComponent
                                                context={context}
                                                customer={customer}
                                                expand={true}
                                            />, 
                                            false
                                        );
                                    }} 
                                />
                                <span>Customer</span>
                            </div>
                        )}

                        {permissions.canEditActivities && (
                            <div className="activity-component-footer-icon">
                                <Pencil
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (!utils.isEmpty(dishes)) {
                                            activity.dishes = dishes;
                                        }
                                        context.onNavigate("edit-customer-purchase", {
                                            customer: customer,
                                            activityToEdit: activity,
                                            onSubmit: onChange,
                                        });
                                    }}
                                />
                                <span>Edit</span>
                            </div>
                        )}

                        {permissions.canDeleteActivities && (
                            <div className="activity-component-footer-icon">
                                <Trash2
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onDelete();
                                    }}
                                />
                                <span>Delete</span>
                            </div>
                        )}

                        <TaskAcceptButton
                            taskDate={activity.startingAt}
                            status={activity.status}
                            assignedTo={activity.assignedTo}
                            isAccepted={activity.assigneeAccept}
                            handleClick={handleAssigneeStatusChange}
                        />

                        {activityService.canPeerReview(activity, status) && (
                            <div className="activity-component-footer-icon">
                                <motion.div
                                    animate={minibarCountAnimation}
                                    transition={minibarCountTransition}
                                >
                                    <UserCheck 
                                        onClick={handlePeerReview}
                                    />
                                </motion.div>
                                <span>Review</span>
                            </div>
                        )}

                        {/* Mark activity started */}
                        {activityService.canStartActivity(activity, status) && (
                            <div className="activity-component-footer-icon">
                                <StatusCircle
                                    record={activity}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleSetActivityStatusManually(ActivityStatus.Started);
                                    }}
                                />
                                <span>Start</span>
                            </div>
                        )}

                        {/* Todo (dev-100): for this, we have to fetch the dishes, which we normally don't do until the activity details component is expanded */}
                        {/* Mark activity started */}
                        {activityService.canCompleteActivity(activity, status, stillRequirePhotos, minibarCount) && (
                            <div className="activity-component-footer-icon">
                                <StatusCircle
                                    record={activity}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleSetActivityStatusManually(ActivityStatus.Completed);
                                    }}
                                />
                                <span>Complete</span>
                            </div>
                        )}

                        {/* Open ("uncomplete") activity again */}
                        {activityService.canReopenActivity(activity, status) && (
                            <div className="activity-component-footer-icon">
                                <StatusCircle
                                    record={activity}
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleSetActivityStatusManually(ActivityStatus.Started);
                                    }}
                                />
                                <p>Reopen</p>
                            </div>
                        )}

                        {/* Can see minibar count always, but only edit if date is today, and it's not completed (see in MinibarTableContext) */}
                        {activity && ActivityStatus.Started.lesserThanOrEqual(activity.status) && activity.subCategory === "checkin-prep" && (
                            <div className="activity-component-footer-icon">
                                <motion.div
                                    animate={minibarCountAnimation}
                                    transition={minibarCountTransition}
                                >
                                    <Candy
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDisplayMinibarCount();
                                        }}
                                    />
                                </motion.div>
                                <span>Minibar</span>
                            </div>
                        )}

                        {/* Can see minibar count always, but only edit if date is today, and it's not completed (see in MinibarTableContext) */}
                        {activity && ActivityStatus.Started.lesserThanOrEqual(activity.status) && activity.subCategory === "checkout" && (
                            <div className="activity-component-footer-icon">
                                <motion.div
                                    animate={minibarCountAnimation}
                                    transition={minibarCountTransition}
                                >
                                    <Candy
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDisplayMinibarCount();
                                        }}
                                    />
                                </motion.div>
                                <span>Minibar</span>
                            </div>
                        )}

                        <PhotoUploadButton
                            instructions={activityInfo?.photoInstructions}
                            photos={photos}
                            onUpload={onUploadPhoto}
                            enableUpload={activityService.canAddPhotos(activity, status)}
                            path={activityService.getActivityPhotoFilePath(activity)}
                            isRequired={stillRequirePhotos}
                        />
                      
                        {activity && ActivityStatus.Started.lesserThanOrEqual(activity.status) && activity.subCategory === "housekeeping" && (
                            <div className="activity-component-footer-icon">
                                <motion.div
                                    animate={minibarCountAnimation}
                                    transition={minibarCountTransition}
                                >
                                    <Candy
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onDisplayMinibarCount();
                                        }}
                                    />
                                </motion.div>
                                <span>Minibar</span>
                            </div>
                        )}

                        {context.enableRecordIssues && (permissions.isAdmin || activity.issue === "attention" || activity.issue === "pending_approval") && (
                            <div className="activity-component-footer-icon">
                                <IssueFlagButton
                                    record={activity}
                                    onSubmitInput={onSubmitIssueInput}
                                />
                            </div>
                        )}

                    </div>
                    <MetaInfo document={activity} />
                </div>
            ) : (
                <></>
            )}
        </div>
    );
};
