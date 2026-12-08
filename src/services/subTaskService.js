import * as subTaskDao from "../daos/subTaskDao.js";
import { commitTx, decideCommit } from "../daos/dao.js";

export async function get(parent, onError) {
    return await subTaskDao.get(parent, onError);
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

    const result = subTaskDao.update(record, data, onError, writes);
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