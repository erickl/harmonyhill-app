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

export default function SubTaskComponent({context, record, parent, showMoreInfo, onDelete}) {
    const completedInitally = !utils.isEmpty(record.completedAt);

    const [completed, setCompleted] = useState(completedInitally);
    const [expanded, setExpanded] = useState(false);
    const [parentInternal, setParentInternal] = useState(parent);

    const { user } = useUserPermissions();
    const { onError } = useToast();
    const { onDisplayPopup, hidePopup } = useGenericModal();

    const handleClick = async (state) => {
        const updateData = {
            completedAt: !state ? utils.now() : null,
            completedBy: !state ? user.name : null
        };
        await utils.wait(2000);
        return await subTaskService.update(record, updateData, onError);
    }

    useEffect(() => {
        if(!parentInternal) {
            (async() => {
                const parent_ = await getParent(record);
                setParentInternal(parent_);
            })();
        }
    }, [parent]);

    return (
        <div className='box' onClick={() => setExpanded(prev => !prev)}>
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
                        onClick={handleClick}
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
                    <div className="box-body-row-1">
                        <span>{record.description ? `Description: ${record.description}` : ""}</span>
                        
                    </div>
                    <div className="box-body-row-2">
                        <span>{record.duration && record.duration > 0 ? `Duration: ${record.duration} minutes` : ""}</span>
                    </div>
                    {record.deadlineAt && (
                        <div>
                            <span>Deadline: {utils.to_ddMMM_HHmm(record.deadlineAt)}</span>
                        </div>
                    )}
                    
                    <div className="subtask-footer">
                        {/* Todo: for now the only possible parent is a customer */}
                        {showMoreInfo && parentInternal && (
                            <UserRoundSearch 
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDisplayPopup(
                                        "", 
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