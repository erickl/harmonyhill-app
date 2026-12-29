import * as logsDao from "../daos/logsDao.js";
import * as utils from "../utils.js";
import {commitTx, decideCommit, getOne} from "../daos/dao.js";
import {getOne as getActivity} from "./activityService.js";
import {getOne as getBooking} from "./bookingService.js";
import * as ActivityStatus from "../models/ActivityStatus.js";

export async function get(filters, onError) {
    const logs = await logsDao.get(filters, onError);
    return logs;
}

export async function getDocument(path, onError) {
    const pathArray = path.split("/");
    const id = pathArray.pop();
    const document = await logsDao.getDocument(pathArray, id, onError);
    return document;
}

export async function remove(id, onError, writes = []) {
    const commit = decideCommit(writes);

    const result = await logsDao.remove(id, onError, writes);
    if(result === false) return false;

    if(commit) {
        if((await commitTx(writes, onError)) === false) return false;
    }

    return result;
}

export async function getDeleted(id, onError) {
    const docs = await logsDao.getDeleted(id, onError);
    if(docs.length === 0) return null;
    return docs[0];
}

/**
 * Get update logs from the updates sub collection of a DB record
 */
export async function getRecordLogs(record, onError) {
    let updateLogs = await logsDao.getUpdateLogs(record, onError);

    // The old way of logging updates, for older records
    if(utils.isEmpty(updateLogs)) {
        updateLogs = record.updateLogs;
        if(!updateLogs) updateLogs = [];
        updateLogs = updateLogs.reduce((m, log) => {
            m.push({diff: [log], createdBy: "-", createdAt: null});
            return m;
        }, []);
    }

    return updateLogs;
}

export async function buildLogsDom(record, onError) {
    const updateLogs = await getRecordLogs(record);
    let builtLogs = updateLogs.map((log, i) => {
        const dateStr = log.createdAt ? utils.to_ddMMM_HHmm(log.createdAt) : "-";
        return (
            <div key={`update-${i}`}>
                {log.createdBy}, {dateStr}
                {log.diff.map((field, j) => {
                    return (
                        <div key={`diff-${j}`}>
                            - {field}
                        </div>
                    );
                })}
                <br/>
            </div>    
        );
    });

    builtLogs.unshift(<>
        <div key="create">
            Created by {record.createdBy}, {utils.to_ddMMM_HHmm(record.createdAt)}
        </div>
        <br/>
    </>);

    return builtLogs;
}

export async function toArrays(filters, onProgress, onError) {
    const documents = await get(filters, onError);

    const headers = [
        "createdAt",
        "action",
        "createdBy",
        "document",
    ];

    let rows = [headers];

    const result = await Promise.all(documents.map(async (document) => {
        let values = [];
        for(const header of headers) {
            if(header === "document") {
                const docPathAndId = document[header];
                const lastSlash = docPathAndId.lastIndexOf('/');
                const path = docPathAndId.slice(0, lastSlash);  
                const id = docPathAndId.slice(lastSlash + 1); 
                let doc = null;
                let activity
                if(document.action === "delete") {
                    doc = await getDeleted(docPathAndId, onError);
                    if(doc && doc.category === "guest expenses") {
                        const booking = await getBooking(doc.bookingId);
                        activity = await getActivity(booking, doc.activityId);
                    }
                } else {
                    doc = await getOne(path, id, onError);
                }

                delete doc["ref"];
                 
                values.push(path);
                values.push(id);
                if(doc) {
                    values.push("DOCUMENT --> ");
                    Object.entries(doc).forEach(([key, val]) => values.push(`${key}: ${val}`));
                }
                if(activity) {
                    values.push("ACTIVITY --> ");
                    Object.entries(activity).forEach(([key, val]) => values.push(`${key}: ${val}`));
                }
            } else {
                values.push((utils.exists(document, header) ? document[header] : "-"));
            }
            //onProgress((i/documents.length)*100);
        }

        return values;
    }));

    onProgress(100);
    result.unshift(headers);
    return result;
}

export async function addStatusLog(record, newStatus, onError, writes) {
    const commit = decideCommit(writes);

    const statusInfo = ActivityStatus.instance(newStatus);

    const statusLog = {
        name: newStatus,
        code: statusInfo ? statusInfo.code : -1,
    };

    const statusUpdateResult = await logsDao.addStatusLog(record, statusLog, onError, writes);
    if (statusUpdateResult === false) return false;

    if (commit) {
        if ((await commitTx(writes, onError)) === false) return false;
    }

    return statusLog;
}

export async function getStatusLogs(record, onError) {
    return await logsDao.getStatusLogs(record, onError);
}

export async function buildStatusLogsDom(statusLogs, record, onError) {
    if (utils.isEmpty(statusLogs)) {
        statusLogs = await getStatusLogs(record, onError);
        if (statusLogs === false) statusLogs = [];
    }

    const builtLogs = statusLogs.map((log) => {
        return <div>
            {`${utils.capitalizeWords(log.name)}, ${log.createdBy}, ${utils.to_ddMMM_HHmm(log.createdAt)}`}
        </div>
    });

    return builtLogs;
}