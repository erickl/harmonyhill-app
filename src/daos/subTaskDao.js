import * as dao from "./dao.js";

export function subscribe(parent, setDocs, onError) {
    const path = dao.getPath(parent);
    path.push(parent.id, dao.constant.SUB_TASKS);
    return dao.subscribe(path, setDocs, {}, onError);
}

export async function get(parent, onError) {
    const path = dao.getPath(parent);
    path.push(parent.id, dao.constant.SUB_TASKS);
    const filter = {};
    const subTasks = await dao.get(path, filter, {}, -1, onError);
    return subTasks;
}

export async function add(parent, subTask, onError, writes) {
    const path = dao.getPath(parent);
    path.push(parent.id, dao.constant.SUB_TASKS);
    const id = `${parent.id}-task-${Date.now()}`;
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