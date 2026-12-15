import { Plus } from 'lucide-react';
import { useGenericModal } from '../context/GenericContext.js';
import "./AddSubTaskButton.css";
import AddSubTaskForm from './AddSubTaskForm.js';

export default function AddSubTaskButton({context, parent}) {
    const { onDisplayPopup, hidePopup } = useGenericModal();
    
    const handleAddSubTask = () => {      
        onDisplayPopup(
            "New Task", 
            <AddSubTaskForm
                context={context} 
                parent={parent} 
                close={hidePopup}
            />, 
            false
        );
    }

    return (
        <div className='add-sub-task-button'>
            <Plus
                onClick={(e) => {
                    e.stopPropagation();
                    handleAddSubTask();
                }}
            />
            <span>Add Task</span>
        </div>
    );
}