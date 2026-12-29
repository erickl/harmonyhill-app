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
        const statusLogsDom = await logsService.buildStatusLogsDom(statusLogs, record, onError);
        onDisplayPopup("Status Logs", statusLogsDom);
    }

    // todo: this was in ActivityComponent.js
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

    const lastStatusMessage = getLastStatus();

    return (
        <div onClick={(e) => {
            e.stopPropagation();
            displayStatusLogs();
        }}>
            {Array.isArray(statusLogs) && statusLogs.length > 0 ? (
                <span>
                    <strong>Status:</strong> {utils.capitalizeWords(statusLogs[0].name)}
                </span>
            ) : Array.isArray(statusLogs) && statusLogs.length === 0 ? (
                <span>
                    <strong>Status:</strong> Good To Go
                </span>
            ) : (
                <span>
                    <strong>Status:</strong> Loading...
                </span>
            )}
        </div>
    );
}