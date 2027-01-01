import React, { useState, useEffect } from 'react';
import * as utils from "../utils.js";
import "./ChangeLogsComponent.css";
import * as logsService from "../services/logsService.js";
import { useToast } from "../context/ToastContext.js";
import { useMarkDownModal } from "../context/MarkDownContext.js";
import { useUserPermissions } from '../context/UserPermissionsContext.js';
import Spinner from './Spinner.js';
import SheetUploader from './SheetUploader.js';
import ConfirmModal from "./ConfirmModal.js";
import { FileUp, Trash2 } from 'lucide-react';
import CardHeader from './CardHeader.js';

export default function ChangeLogsComponent({ context }) {
    const [loading, setLoading] = useState(true);
    const [loadingExpanded, setLoadingExpanded] = useState({});

    const [logs, setLogs] = useState([]);
    const [logToDelete, setLogToDelete] = useState(null);
    const [expandedLogs, setExpandedLogs] = useState({});
    const { onError } = useToast();
    const { onDisplayMarkdown } = useMarkDownModal();
    const { permissions } = useUserPermissions();

    const handleSetExpanded = async (log) => {
        let updatedExpandedList = { ...(expandedLogs || {}) };
        const compressed = utils.isEmpty(updatedExpandedList[log.id]);
        if (compressed) {
            //setLoadingExpanded((prev) => ({...prev, [expense.id]: true}));
            //await get the changed document... todo
            //setLoadingExpanded((prev) => ({...prev, [expense.id]: false}));
            updatedExpandedList[log.id] = log;
        } else {
            updatedExpandedList[log.id] = null;
        }

        setExpandedLogs(updatedExpandedList);
    }

    const displayDocument = async (log) => {
        const document = await logsService.getDocument(log.document, onError);
        onDisplayMarkdown("Data", document);
    }

    const handleDeleteLog = async () => {
        if (!logToDelete || utils.isEmpty(logToDelete.id)) {
            return;
        }
        const result = await logsService.remove(logToDelete.id, onError);
        if (result) {
            setLogToDelete(null);
        }
    }

    useEffect(() => {
        const getLogs = async () => {
            const filter = { after: utils.now(-20), action: "delete" };
            const userLogs = await logsService.get(filter, onError);
            setLogs(userLogs);
            setLoading(false);
        }

        getLogs();
    }, []);

    const getDataForExport = async (filterValues, onProgress) => {
        const rows = await logsService.toArrays(filterValues, onProgress, onError);
        return rows;
    }

    if (loading) {
        return (
            <p>Loading...</p>
        );
    }

    const cardHeaderOptionsMenu = (<>
        {permissions.isAdmin && (
            <div style={{ display: "flex", }}>
                <SheetUploader label={""} onExportRequest={getDataForExport} filterHeaders={{
                    "after": "date",
                    "before": "date",
                    "action": "string"
                }} />
            </div>
        )}
    </>);

    return (
        <div className="fullscreen">
            <CardHeader
                context={context}
                title={"Change Logs"}
                optionsMenu={cardHeaderOptionsMenu}
            />
           
            <div className="card-content">
                {logs.map((log) => {
                    const collectionName = log.document.slice(0, log.document.lastIndexOf("/"));
                    const documentId = log.document.split("/").pop();
                    return (
                        <React.Fragment key={log.id}>
                            <div className="log-box" onClick={() => handleSetExpanded(log)}>
                                <div className="log-header">
                                    <div className="log-header-left">
                                        <div className="log-title">
                                            {`${utils.capitalizeWords(log.action)}`}
                                        </div>
                                    </div>
                                    <div className="log-header-right">
                                        <div>
                                            {collectionName}
                                        </div>
                                        <div className="expand-icon">
                                            {expandedLogs[log.id] ? '▼' : '▶'}
                                        </div>
                                    </div>
                                </div>

                                <div>
                                    {utils.to_ddMMYY(log.createdAt, "/")}
                                </div>

                                {loadingExpanded?.[log.id] === true ? (
                                    <Spinner />
                                ) : expandedLogs?.[log.id] ? (
                                    <div className="log-body">
                                        <div>
                                            Done by: {log.createdBy}
                                        </div>
                                        <div>
                                            Document ID: {documentId}
                                        </div>
                                        <div className="log-body-footer">
                                            <div className="log-body-footer-icon">
                                                <FileUp
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        displayDocument(log);
                                                    }}
                                                />
                                                <p>Open</p>
                                            </div>
                                            <div className="log-body-footer-icon">
                                                <Trash2
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setLogToDelete(log);
                                                    }}
                                                />
                                                <p>Delete</p>
                                            </div>
                                        </div>
                                    </div>
                                ) : (<></>)}
                            </div>
                        </React.Fragment>
                    );
                })}
            </div>

            {logToDelete && (
                <ConfirmModal
                    onCancel={() => setLogToDelete(null)}
                    onConfirm={handleDeleteLog}
                />
            )}
        </div>
    );
}
