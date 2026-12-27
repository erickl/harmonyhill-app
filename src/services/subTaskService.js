import * as subTaskDao from "../daos/subTaskDao.js";
import * as utils from "../utils.js";
import * as logsService from "./logsService.js"
import { commitTx, decideCommit } from "../daos/dao.js";
import * as ActivityStatus from "../models/ActivityStatus.js";

export async function getOne(parent, options, onError) {
    return await subTaskDao.getOne(parent, options, onError);
}

export async function get(parent, options, onError) {
    return await subTaskDao.get(parent, options, onError);
}

export async function getAll(onError) {
    return await subTaskDao.getAll({}, onError);
}

export function subscribeAll(setDocs, options, onError) {
    return subTaskDao.subscribeAll(setDocs, options, onError); 
}

export function subscribe(parent, setDocs, options, onError) {
    if(parent) {
        return subTaskDao.subscribe(parent, setDocs, options, onError);
    } else {
        return subscribeAll(setDocs, options, onError);
    }
}

export async function add(parent, data, onError, writes = []) {
    const commit = decideCommit(writes);

    const result = await subTaskDao.add(parent, data, onError, writes);
    if(result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function updateStatus(record, newState, onError, writes = []) {
    const commit = decideCommit(writes);

    const addStatusLogResult = await logsService.addStatusLog(record, newState ? "completed" : "good to go", onError, writes);
    if(addStatusLogResult === false) return false;

    const updateData = {
        completedAt: newState ? utils.now() : null,
    };

    const updateResult = await update(record, updateData, onError, writes);
    if(updateResult === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return updateResult;
}

export async function update(record, data, onError, writes = []) {
    const commit = decideCommit(writes);

    const result = await subTaskDao.update(record, data, onError, writes);
    if(result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function remove(record, onError, writes = []) {
    const commit = decideCommit(writes);

    const result = await subTaskDao.remove(record, onError, writes);
    if(result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export function validate(data, onError) {
    try {
        if(utils.isEmpty(data.title)) {
            return onError(`Give it a title`);
        }

        if(utils.isEmpty(data.deadlineAt)) {
            return onError(`Set a deadline`);
        }

        if(utils.isEmpty(data.assignedTo)) {
            return onError(`Assign it to a team member`);
        }
    } catch(e) {
        onError(e);
        return true;
    }
    return true;
}

export async function getTemplates(key, onError) {
    return await subTaskDao.getTemplates(key, onError);
}