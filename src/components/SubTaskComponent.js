import {useState, useEffect} from 'react';
import "./SubTaskComponent.css";
import * as subTaskService from "../services/subTaskService.js";
import { Checkbox, FormControlLabel } from '@mui/material';
import * as utils from "../utils.js";
import { useUserPermissions } from '../context/UserPermissionsContext.js';
import { useToast } from '../context/ToastContext.js';
import { Pencil, Trash2 } from 'lucide-react';
import AddSubTaskForm from './AddSubTaskForm.js';
import { useGenericModal } from '../context/GenericContext.js';
import CheckBox from './CheckBox.js';
import {getParent} from "../daos/dao.js";
import TaskAssigneeComponent from './TaskAssigneeComponent.js';
import {UserRoundSearch} from "lucide-react";
import BookingComponent from './BookingComponent.js';
import DurationIcon from './DurationIcon.js';
import MetaInfo from './MetaInfo.js';
import RecordStatusLogsComponent from './RecordStatusLogsComponent.js';

export default function SubTaskComponent({context, record, parent, showMoreInfo, onDelete}) {
    const completedInitally = !utils.isEmpty(record.completedAt);

    const [completed, setCompleted] = useState(completedInitally);
    const [expanded, setExpanded] = useState(false);
    const [triggerReload, setTriggerReload] = useState(0);
    const [parentInternal, setParentInternal] = useState(parent);

    const { user } = useUserPermissions();
    const { onError } = useToast();
    const { onDisplayPopup, hidePopup } = useGenericModal();

    const handleCheckBoxClick = async (currentState) => {
        const result = await subTaskService.updateStatus(record, !currentState, onError);
        if(result !== false) setTriggerReload(triggerReload+1);
        return result;
    }

    useEffect(() => {
        if(!parentInternal) {
            (async() => {
                const parent_ = await getParent(record);
                setParentInternal(parent_);
            })();
        }
    }, [parent]);

    const handleExpand = async (current) => {
        if(!current) setTriggerReload(triggerReload+1);
        setExpanded(!current);
    }

    return (
        <div className='box' onClick={() => handleExpand(expanded)}>
            <div className='box-header'>
                <div className='box-header-assignee'>
                    <TaskAssigneeComponent 
                        initialAssigneeName={record.assignedTo}
                    />
                </div>
                <div className='box-header-main'>
                    <CheckBox
                        label={record.title}
                        checked={completed}
                        onClick={handleCheckBoxClick}
                    />
                    {showMoreInfo && !utils.isEmpty(parentInternal?.name) && (
                        <div className='box-header-parent'>
                            For: {parentInternal.name}
                        </div>
                    )}
                </div>

                <div className='box-header-end'>
                    <DurationIcon duration={record.duration}/>
                    {record.deadlineAt && (
                        <span>
                            {utils.to_ddMMM(record.deadlineAt)}
                        </span>
                    )}
                </div>

            </div>
            
            {expanded && (
                <div className='box-body'>
                    <RecordStatusLogsComponent 
                        record={record} 
                        context={context}
                        triggerReload={triggerReload}
                    />

                    {record.description && ( <span>Description: {record.description}</span>)}
                    {record.duration && ( <span>Duration: {record.duration} minutes</span> )} 
                    {record.deadlineAt && (<span>Deadline: {utils.to_ddMMM_HHmm(record.deadlineAt)}</span> )}
                    
                    <div className="subtask-footer">
                        {/* Todo: for now the only possible parent is a customer */}
                        {showMoreInfo && parentInternal && (
                            <UserRoundSearch 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDisplayPopup(
                                        "Booking", 
                                        <BookingComponent
                                            context={context}
                                            customer={parentInternal}
                                            expand={true}
                                        />, 
                                    );
                                }} 
                            />
                            
                        )}

                        <Trash2 
                            onClick={(e) => {
                                e.stopPropagation();
                                onDelete(record);
                            }}
                        />

                        {parentInternal && (
                            <Pencil
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDisplayPopup(
                                        "Edit Task", 
                                        <AddSubTaskForm
                                            context={context} 
                                            record={record}
                                            parent={parentInternal} 
                                            close={hidePopup}
                                        />, 
                                    );
                                }}
                            />
                        )}
                    </div>
                    <MetaInfo document={record}/>
                </div>
            )}
        </div>
    );
}