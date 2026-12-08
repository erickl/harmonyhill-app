import {useEffect, useState, useMemo} from 'react';
import SubTaskComponent from './SubTaskComponent.js';
import * as subTaskService from "../services/subTaskService.js";
import { useToast } from '../context/ToastContext.js';
import { Plus } from 'lucide-react';

export default function SubTaskList({context, parent}) {
    const [subTasks, setSubTasks] = useState([]);

    const {onError} = useToast();

    useEffect(() => {
        (async() => {
            const subTasks_ = await subTaskService.get(parent, onError);
            setSubTasks(subTasks_);
        })();
    }, [parent]);

    return (
        <div>
            {subTasks.map((subTask, i) => {
                return (
                    <SubTaskComponent
                        context={context}
                        record={subTask}
                        parent={parent}
                    />
                );
            })}
        </div>
    );
}