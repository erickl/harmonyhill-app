import {useState, useEffect} from 'react';
import "./SubTaskComponent.css";
import * as subTaskService from "../services/subTaskService.js";
import { Checkbox, FormControlLabel } from '@mui/material';
import * as utils from "../utils.js";
import { useUserPermissions } from '../context/UserPermissionsContext.js';
import { useToast } from '../context/ToastContext.js';

export default function SubTaskComponent({context, record, parent}) {
    const completedInitally = !utils.isEmpty(record.completedAt);

    const [completed, setCompleted] = useState(completedInitally);
    const [expanded, setExpanded] = useState(false);

    const { user } = useUserPermissions();
    const { onError } = useToast();

    return (
        <div className='box' onClick={() => setExpanded(prev => !prev)}>
            <div className='box-header'>
                <FormControlLabel
                    onClick={(e) => e.stopPropagation()}
                    // sx={{ display: 'flex', width: '100%', mt: 2 }}
                    control={
                        <Checkbox
                            checked={completed}
                            onChange={(e) => {
                                setCompleted((prev) => {
                                    const updateData = {
                                        completedAt: !prev ? utils.now() : null,
                                        completedBy: !prev ? user.name : null
                                    };
                                    const result = subTaskService.update(record, updateData, onError);
                                    return !prev;
                                });
                            }}
                        />
                    }
                    label={record.title}
                />
                <span>
                    Placeholder
                </span>
            </div>
            
            {expanded && (
                <div className='box-body'>
                    <span>Details</span>
                </div>
            )}
        </div>
    );
}