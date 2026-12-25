import React, { useState, useEffect, useRef } from 'react';
import ActivityComponent from './ActivityComponent.js';
import TodoComponent from "./TodoComponent.js";
import * as activityService from "../services/activityService.js";
import * as mealService from "../services/mealService.js";
import { useConfirmationModal } from '../context/ConfirmationContext.js';
import { useToast } from '../context/ToastContext.js';
import { useSuccessNotification } from '../context/SuccessContext.js';
import { useUserPermissions } from '../context/UserPermissionsContext.js';
import * as utils from "../utils.js";
import Spinner from './Spinner.js';
import "./ActivitiesByDate.css";
import { update } from '../daos/userDao.js';
import * as todoService from "../services/todoService.js";
import * as subTaskService from "../services/subTaskService.js";
import { getType } from "../daos/dao.js";
import SubTaskComponent from './SubTaskComponent.js';

export default function ActivitiesByDate({ context, customer, filter, date, date1, date2, subscribe, includeTodos, includeSubTasks }) {
    const [activities, setActivities] = useState([]);
    const [todos, setTodos] = useState([]);
    const [subTasks, setSubTasks] = useState([]);

    const listSize = activities.length + todos.length + subTasks.length;
    
    const today = utils.today();

    let from = date1 ? date1.startOf('day') : null;
    let to = date2 ? date2.endOf('day') : null;

    if (date) {
        from = date.startOf('day');
        to = date.endOf('day');
    }

    // input date(s) define 1 particular day, not a range of dates
    const singleDate = utils.dateIsSame(to, from, true);

    const isBeforeToday = utils.isBeforeToday(from) && utils.isBeforeToday(to);
    const isToday = singleDate && utils.isToday(from);
    const isThisWeek = (from !== null && to !== null) ? (from > today && to < utils.today(8)) : false;

    if (!filter) filter = {};
    let headerTitle = `Unscheduled (${activities.length})`;

    // if all input dates === null, then filter => {date: null}, which means getting unscheduled activities
    if (from || to) {
        if (from && to) {
            filter.after = from;
            filter.before = to;
            if (isToday) headerTitle = `Today, ${utils.to_ddMMM(from)}`;
            else if (singleDate) headerTitle = `${utils.to_www_ddMMM(from)}`;
            else headerTitle = `${utils.to_www_ddMMM(from)} - ${utils.to_www_ddMMM(to)}`;
        }
        else if (from && !to) {
            filter.after = from;
            if (customer) headerTitle = `After checkout`;
            else headerTitle = `After ${utils.to_www_ddMMM(from)}`;
        }
        else if (!from && to) {
            filter.before = to;
            if (customer) headerTitle = `Before checkin`;
            else headerTitle = `Before ${utils.to_www_ddMMM(to)}`;
        }
    } else if (date) {
        headerTitle = `${utils.to_ddMMM(date)}`;
    } 
    else if(date === null) { // unscheduled
        filter.date = null;
    }

    if (filter.completed === false && date2 <= today) {
        headerTitle = `Overdue (${listSize})`;
    }

    if (filter.issues === true) {
        headerTitle = `Issues (${listSize})`;
    }

    else if (filter.reviewedAt === null) {
        headerTitle = `To Be Reviewed (${listSize})`;
    }

    const doSubscribe = subscribe || isToday || isThisWeek || !utils.isEmpty(filter.issues);

    const [expanded, setExpanded] = useState(true);//isToday || doSubscribe);
    const [loading, setLoading] = useState(true);
    
    const [lastUpdate, setLastUpdate] = useState(null);

    const { onError } = useToast();
    const { onConfirm } = useConfirmationModal();
    const { onSuccess } = useSuccessNotification();
    const { permissions, user } = useUserPermissions();

    const handleSetExpanded = async () => {
        setExpanded(prev => !prev);
    }

    const handleDeleteActivity = async (activity) => {
        onConfirm(`Are you sure you want to delete this ${activity.displayName}?`, async () => {
            if (!activity || utils.isEmpty(activity.id)) return;

            let deleteActivityResult = false;
            if (activity.category === "meal") {
                deleteActivityResult = mealService.removeMeal(activity, onError);
            } else {
                deleteActivityResult = await activityService.remove(activity, onError);
            }

            // Delete activity from the current GUI list
            if (deleteActivityResult !== false) {
                // If there's a activities update subscription, no need to manually adjust the state
                if (doSubscribe) return;

                const newActivities = activities.filter((act) => act.id !== activity.id);
                setActivities(newActivities);

                onSuccess();
            }
        });
    };

    const handleDeleteTodo = async (todo) => {
        onConfirm(`Are you sure you want to delete this todo?`, async () => {
            if (!todo || utils.isEmpty(todo.id)) return;

            let deleteResult = await todoService.remove(todo, onError);

            // Delete from the current GUI list
            if (deleteResult !== false) {
                // If there's a subscription, no need to manually adjust the state
                if (doSubscribe) return;

                const newTodos = todos.filter((t) => t.id !== todo.id);
                setTodos(newTodos);
            }
        });
    };

    const handleDeleteSubTask = async (subTask) => {
        onConfirm(`Are you sure you want to delete this task?`, async () => {
            if (!subTask || utils.isEmpty(subTask.id)) return;

            const deleteResult = await subTaskService.remove(subTask, onError);

            // Delete from the current GUI list
            if (deleteResult !== false) {
                // If there's a subscription, no need to manually adjust the state
                if (doSubscribe) return;

                const newSubTasks = subTasks.filter((t) => t.id !== subTask.id);
                setSubTasks(newSubTasks);
            }
        });
    };

    // Update activities list state
    // 'updatedActivity' might be an update to an existing activity or an entirely new activity (e.g minibar sale)
    const onActivityChange = (updatedActivity) => {
        // If there's a activities update subscription, no need to manually adjust the state
        if (doSubscribe) return;

        if (!updatedActivity) {
            return onError(`Unexpected error: Cannot add new activity to current list`);
        }

        // Update the 'state' for list of displayed activities
        const newActivities = [...activities];

        const existingIndex = newActivities.findIndex((activity) => activity.id === updatedActivity.id);

        // If this is an update, overwrite the old activity
        if (existingIndex !== -1) newActivities[existingIndex] = updatedActivity;

        // Entirely new activity: add and resort the 'state' list
        else {
            newActivities.push(updatedActivity);
            newActivities.sort((a1, a2) => {
                if (utils.isDate(a1.startingAt) && utils.isDate(a2.startingAt)) {
                    return a1.startingAt - a2.startingAt;
                } else {
                    return -1;
                }
            });
        }

        setActivities(newActivities);

        return true;
    };

    const getActivities = async () => {
        let activities = [];
        if (customer) {
            activities = await activityService.get(customer, filter, onError);
        } else {
            activities = await activityService.getAll(filter, onError);
            const todos_ = await todoService.get(null, filter, onError);
            setTodos(todos_);
        }
        setActivities(activities);
        setLoading(false);
        setLastUpdate(utils.to_HHmm());
        return activities;
    };

    const getTodos = async () => {
        if (!customer) {
            const todos_ = await todoService.get(null, filter, onError);
            setTodos(todos_);
            setLoading(false);
            setLastUpdate(utils.to_HHmm());
            return todos_;
        }
        return [];
    };

    // Past activities reload when the date header is expanded
    useEffect(() => {
        if (expanded && !doSubscribe) {
            setLoading(prev => !prev);
            getActivities();
            getTodos();
        }
    }, [expanded]);

    useEffect(() => {
        // Subscribe: Reload whenever there is a change in DB
        if (doSubscribe) {
            const unsubscribeActivities = activityService.subscribe(customer, (liveActivities) => {
                const enhancedLiveActivities = activityService.enhanceActivities(liveActivities);
                setActivities(enhancedLiveActivities);

                setLastUpdate(`${utils.to_HHmm()}`);
                setLoading(false);
            }, filter, onError);

            let unsubscribeTodos = null;
            if (customer === null) {
                unsubscribeTodos = todoService.subscribe((liveTodos) => {
                    setTodos(liveTodos);
                    setLastUpdate(`${utils.to_HHmm()}`);
                    setLoading(false);
                }, filter, onError);
            }

            let unsubscribeSubTasks = null;
            if(includeSubTasks) {
                unsubscribeSubTasks = subTaskService.subscribeAll((liveSubTasks) => {
                    setLastUpdate(`${utils.to_HHmm()}`);
                    setSubTasks(liveSubTasks);
                    setLoading(false);
                }, filter, onError);
            }

            return () => {
                if (unsubscribeActivities) unsubscribeActivities();
                if (unsubscribeTodos) unsubscribeTodos();
                if (unsubscribeSubTasks) unsubscribeSubTasks();
            }
        }
    }, [includeTodos]);

    const todosIncluded = includeTodos ? todos : [];
    const tasks = [...(activities || []), ...(todosIncluded || []), ...(subTasks || [])];
    const tasksSorted = tasks.sort((t1, t2) => {
        const date1 = utils.exists(t1, "startingAt") ? t1.startingAt : t1.deadlineAt;
        const date2 = utils.exists(t2, "startingAt") ? t2.startingAt : t2.deadlineAt;
        if (date1 === null) return -1;
        else if (date2 === null) return 1;
        return date1 - date2;
    });

    return (<>
        {/* If there's a data subscription, remove div if data is empty */}
        {(doSubscribe === false || tasksSorted.length > 0) && (<>
            <div>
                    <h3
                        className={'activity-group-header clickable-header'}
                        onClick={handleSetExpanded}
                    >
                        <div className='activity-group-header-left'>
                            <div>
                                {`${headerTitle}${(isToday ? ` | ${utils.to_HHmm()}` : "")}`}
                            </div>

                        </div>

                        <div className='activity-group-header-right'>
                            {lastUpdate && (<>
                                {doSubscribe && (
                                    <span className='subscription-notification'>•</span>
                                )}
                                <div className='last-updated-info'>
                                    Last updated {lastUpdate}
                                </div>
                            </>)}
                            <span className="expand-icon">
                                {expanded ? ' ▼' : ' ▶'}
                            </span>
                        </div>
                    </h3>
                    {expanded && loading ? (
                        <Spinner />
                    ) : expanded && !loading ? (
                        <div>
                            {tasksSorted.map((task, index) => {
                                let task_ = null;
                                if (utils.exists(task, "startingAt")) {
                                    task_ = <ActivityComponent
                                        key={`activity-${task.id}`}
                                        inputCustomer={customer}
                                        activity={task}
                                        onChange={(newActivity) => onActivityChange(newActivity)}
                                        context={context}
                                        onDelete={() => handleDeleteActivity(task)}
                                    />;
                                } else {
                                    if(getType(task) === "todos") {
                                         task_ = <TodoComponent
                                            key={`todo-${task.id}`}
                                            todo={task}
                                            context={context}
                                            onDelete={() => handleDeleteTodo(task)}
                                        />;
                                        
                                    } else {
                                       task_ = <SubTaskComponent
                                            key={`subtask-${task.id}`}
                                            record={task}
                                            context={context}
                                            onDelete={() => handleDeleteSubTask(task)}
                                            showMoreInfo={true}
                                        />;
                                    }
                                }
                                return task_;
                            })}
                        </div>
                    ) : (
                        null
                    )}
            </div>
        </>)}
    </>)
}