import * as subTaskDao from "../daos/subTaskDao.js";
import * as utils from "../utils.js";
import { commitTx, decideCommit } from "../daos/dao.js";

export async function get(parent, setDocs, onError) {
    return await subTaskDao.get(parent, setDocs, onError);
}

export function subscribe(parent, setDocs, onError) {
    return subTaskDao.subscribe(parent, setDocs, onError);
}

export async function add(parent, data, onError, writes = []) {
    const commit = decideCommit(writes);

    const result = subTaskDao.add(parent, data, onError, writes);
    if(result === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return result;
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

export async function remove(record, onError, writes) {
    const commit = decideCommit(writes);

    const result = subTaskDao.remove(record, onError, writes);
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
    } catch(e) {
        onError(e);
        return true;
    }
    return true;
}