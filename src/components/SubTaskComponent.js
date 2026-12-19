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

export default function SubTaskComponent({context, record, parent, handleDelete}) {
    const completedInitally = !utils.isEmpty(record.completedAt);

    const [completed, setCompleted] = useState(completedInitally);
    const [expanded, setExpanded] = useState(false);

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

    return (
        <div className='box' onClick={() => setExpanded(prev => !prev)}>
            <div className='box-header'>
                <CheckBox
                    label={record.title}
                    checked={completed}
                    onClick={handleClick}
                />

                <div className='box-header-end'>
                    {record.deadlineAt && (
                        <span>
                            {utils.to_ddMMM_HHmm(record.deadlineAt)}
                        </span>
                    )}
                    <Pencil
                        onClick={(e) => {
                            e.stopPropagation();
                            onDisplayPopup(
                                "Edit Task", 
                                <AddSubTaskForm
                                    context={context} 
                                    record={record}
                                    parent={parent} 
                                    close={hidePopup}
                                />, 
                                false
                            );
                        }}
                    />
                </div>

            </div>
            
            {expanded && (
                <div className='box-body'>
                    <div className="box-body-row-1">
                        <span>{record.description ? `Description: ${record.description}` : ""}</span>
                        <Trash2 
                            onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(record);
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}