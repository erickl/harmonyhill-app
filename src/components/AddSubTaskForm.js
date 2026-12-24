import { useState } from 'react';
import TextInput from './TextInput.js';
import MyDatePicker from './MyDatePicker.js';
import ButtonsFooter from './ButtonsFooter.js';
import { useToast } from '../context/ToastContext.js';
import { useSuccessNotification } from '../context/SuccessContext.js';
import {useUserPermissions} from "../context/UserPermissionsContext.js";
import * as subTaskService from "../services/subTaskService.js";
import MultipleChoiceList from './MultipleChoiceList.js';
import * as utils from "../utils.js";

export default function AddSubTaskForm({context, record, parent, close}) {
    const [form, setForm] = useState({
        title : record ? record.title : "",
        description : record ? record.description : "",
        deadlineAt : record ? record.deadlineAt : null,
        deadlineTime : record ? record.deadlineTime : null,
        duration : record ? record.duration : 0,
        assignedTo : record ? record.assignedTo : null,
    });

    const [validationError, setValidationError] = useState(null);
    const [readyToSubmit, setReadyToSubmit] = useState(false);

    const { onError } = useToast();
    const { onSuccess } = useSuccessNotification();
    const { users } = useUserPermissions();

    const validateFormData = async (newForm) => {
        const validationResult = subTaskService.validate(newForm, setValidationError);

        setReadyToSubmit(validationResult);

        if (validationResult === true) {
            setValidationError(null);
        }
    }

    const handleSubmit = async () => {
        try {
            if (!readyToSubmit) return onError(`Not yet ready to submit. Missing obligatory data`);

            let result = false;
            
            if(record) {
                result = await subTaskService.update(record, form, onError);
            }  else {
                result = await subTaskService.add(parent, form, onError);   
            }   

            if (result !== false) {
                setForm({});
                close();
                onSuccess();
            }
        } catch (e) {
            onError(`Submit error: ${e.message}`);
        }
    };

    const onTeamMemberSelect = (fieldName, teamMember) => {
        let name = null;
        if (!teamMember) return;

        if (Array.isArray(teamMember) && teamMember.length > 0) {
            name = teamMember[0];
        } else if (utils.exists(teamMember, "name")) {
            name = teamMember.name;
        } else {
            name = teamMember;
        }

        handleInput({[fieldName]: name});
    }

    const handleInput = (input) => {
        const newForm = {...form, ...input};
        setForm(newForm);
        validateFormData(newForm);
    }

    const teamMembers = users.reduce((m, teamMember) => {
        m[teamMember.name] = teamMember;
        return m;
    }, {});

    const teamMembersSorted = Object.keys(teamMembers).sort();

    return (
        <div>
            <TextInput 
                type={"text"}
                name={"title"}
                label={"Title"}
                value={form.title}
                onChange={handleInput}
            />

            <TextInput 
                type={"text"}
                name={"description"}
                label={"Description"}
                value={form.description}
                onChange={handleInput}
            />

            <MyDatePicker
                name={"deadlineAt"}
                label={"Deadline"}
                date={form.deadlineAt}
                time={form.deadlineTime}
                onChange={handleInput}
            />

            <TextInput 
                type={"number"}
                name={"duration"}
                label={"Duration (minutes)"}
                value={form.duration}
                onChange={handleInput}
            />

            <MultipleChoiceList
                name={"assignedTo"}
                label={"Assign to team member"}
                options={teamMembersSorted}
                current={form.assignedTo}
                onSelect={onTeamMemberSelect}
                maxSelect={1}
            />

            {validationError && (
                <p>Next step: {validationError}</p>
            )}

            <ButtonsFooter
                onCancel={close}
                onSubmit={handleSubmit}
                submitEnabled={readyToSubmit}
            />
        </div>
    );
}