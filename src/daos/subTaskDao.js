import * as dao from "./dao.js";
import { where, orderBy, or } from 'firebase/firestore';
import * as utils from "../utils.js";

export function subscribe(parent, setDocs, options, onError) {
    const path = dao.getPath(parent);
    path.push(parent.id, dao.constant.SUB_TASKS);
    const filters = createQuery(options);
    return dao.subscribe(path, setDocs, filters, onError);
}

export async function get(parent, options, onError) {
    const path = dao.getPath(parent);
    path.push(parent.id, dao.constant.SUB_TASKS);
    const filters = createQuery(options);
    const subTasks = await dao.get(path, filters, {}, -1, onError);
    return subTasks;
}

export async function getOne(parent, options, onError) {
    const path = dao.getPath(parent);
    path.push(parent.id, dao.constant.SUB_TASKS);
    const filters = createQuery(options);
    const subTasks = await dao.get(path, filters, {}, -1, onError);
    return subTasks && subTasks.length > 0 ? subTasks[0] : null;
}

export async function getAll(options, onError) {
    const filters = createQuery(options);
    return await dao.getSubCollections(dao.constant.SUB_TASKS, filters, {}, onError);
}

export function subscribeAll(setDocs, options, onError) {
    const filters = createQuery(options);
    return dao.subscribeAll(dao.constant.SUB_TASKS, setDocs, filters, onError);
}

export async function add(parent, subTask, onError, writes) {
    const path = dao.getPath(parent);
    path.push(parent.id, dao.constant.SUB_TASKS);
    const id = `${parent.id}-task-${subTask.key ?? Date.now()}`;
    return await dao.add(path, id, subTask, onError, writes);
}

export async function update(subTask, data, onError, writes) {
    const path = dao.getPath(subTask);
    return await dao.update(path, subTask.id, data, true, onError, writes);
}

export async function remove(subTask, onError, writes) {
    const path = dao.getPath(subTask);
    return await dao.remove(path, subTask.id, onError, writes);
}

function createQuery(options) {
    const filters = [];

    if(utils.exists(options, "key")) {
        filters.push(where("key", "==", options.key));
    }

    if(utils.exists(options, "date")) {
        const dateStart = options.date.startOf('day');
        const dateEnd = options.date.endOf('day');
        filters.push(where("deadlineAt", ">=", utils.toFireStoreTime(dateStart)));
        filters.push(where("deadlineAt", "<=", utils.toFireStoreTime(dateEnd)));
    }

    if(utils.exists(options, "after")) {
        filters.push(where("deadlineAt", ">=", utils.toFireStoreTime(options.after)));
    }

    if(utils.exists(options, "before")) {
        filters.push(where("deadlineAt", "<=", utils.toFireStoreTime(options.before)));
    }

    return filters;
}

export async function getTemplates(key, onError) {
    const path = `settings/settings-subtasks/${key}`;
    return await dao.get(path, {}, {}, -1, onError);
}