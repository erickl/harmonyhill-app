import {useEffect, useState, useMemo} from 'react';
import SubTaskComponent from './SubTaskComponent.js';
import * as subTaskService from "../services/subTaskService.js";
import { useToast } from '../context/ToastContext.js';
import { Plus } from 'lucide-react';
import { uploadBytes } from 'firebase/storage';

export default function SubTaskList({context, parent}) {
    const [subTasks, setSubTasks] = useState([]);

    const {onError} = useToast();

    useEffect(() => {
        const filter = {};
        const unsubscribe = subTaskService.subscribe(parent, newRecords => {
            setSubTasks(newRecords);
        }, filter, onError);
           
        return () => {
            if(unsubscribe) unsubscribe();
        };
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