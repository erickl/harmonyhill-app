import {useState, useEffect} from 'react';
import * as utils from "../utils.js";
import { useToast } from '../context/ToastContext.js';
import * as logsService from "../services/logsService.js";
import { useGenericModal } from '../context/GenericContext.js';

export default function RecordStatusLogsComponent({record, context, triggerReload}) {
    const [statusLogs, setStatusLogs] = useState(null);

    const { onError } = useToast();
    const { onDisplayPopup, hidePopup } = useGenericModal();

    useEffect(() => {
        (async() => {
            if(triggerReload) {
                const statusLogs_ = await logsService.getStatusLogs(record, onError);
                setStatusLogs(statusLogs_);
            }
        })();
    }, [triggerReload])

    const displayStatusLogs = async () => {
        let statusLogs_ = statusLogs;
        if (utils.isEmpty(statusLogs_)) {
            statusLogs_ = await logsService.getStatusLogs(record, onError);
            if (statusLogs_ === false) statusLogs_ = [];
        }

        const builtLogs = statusLogs_.map((log) => {
            return <div>
                {`${utils.capitalizeWords(log.name)}, ${log.createdBy}, ${utils.to_ddMMM_HHmm(log.createdAt)}`}
            </div>
        });

        onDisplayPopup("Status Logs", builtLogs);
    }

    return (
        <div onClick={(e) => {
            e.stopPropagation();
            displayStatusLogs();
        }}>
            {Array.isArray(statusLogs) && statusLogs.length > 0 ? (
                <span>
                    Status: {statusLogs[0].name}
                </span>
            ) : Array.isArray(statusLogs) && statusLogs.length === 0 ? (
                <span>
                    Status: Good To Go
                </span>
            ) : (
                <span>
                    Status: Loading...
                </span>
            )}
        </div>
    );
}