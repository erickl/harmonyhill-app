import { useState, useEffect } from "react";
import "./AddActivityScreen.css";
import TextInput from "./TextInput.js";
import MultipleChoiceList from "./MultipleChoiceList.js";
import * as activityService from "../services/activityService.js";
import ButtonsFooter from "./ButtonsFooter.js";
import { useConfirmationModal } from "../context/ConfirmationContext.js";
import CardHeader from "./CardHeader.js";
import * as utils from "../utils.js";
import { useToast } from "../context/ToastContext.js";

export default function AddActivityScreen({context, booking, activity}) {
    const [formData, setFormData] = useState(activity);
    const [validationError, setValidationError] = useState(null);
    const [validationWarning, setValidationWarning] = useState(null);
    const [readyToSubmit, setReadyToSubmit] = useState(false);

    const { onConfirm } = useConfirmationModal();
    const {onError} = useToast();

    const validateFormData = (newFormData) => {
        const validationResult = activityService.validate(booking, newFormData, false, setValidationError, setValidationWarning);
        setReadyToSubmit(validationResult);
    }

    const handleSubmit = async () => {
        onConfirm(`Are you sure?`, () => {
            return true;
        });
    }

    const handleChange = (change) => {
        if(typeof change !== 'object' || change === null) {
            return onError(`Internal error. Invalid form change object: ${JSON.stringify(change)}`)
        }

        context.setHasUnsavedChanges(true);

        const nextFormData = ({ ...formData, ...change });
        if (!utils.isEmpty(nextFormData)) {
            setFormData(nextFormData);
        }

        validateFormData(nextFormData);
    };

    // Initial validation
    useEffect(() => {
        validateFormData(formData);
    }, []);

    return (
        <div className="fullscreen">
            <CardHeader
                context={context}
                title={"Add Activity"}
            />

            <div className="card-content">
                <TextInput
                    type="text"
                    name="title"
                    label="Title"
                    value={formData.displayName}
                    onChange={handleChange}
                />

                <MultipleChoiceList 
                    name="participants"
                    label="Participants"
                    current={formData.participants}
                    options={[1,2,3,4,5,6]}
                    maxSelect={1}
                    onSelect={handleChange}
                />

                <ButtonsFooter 
                    onCancel={context.onClose}
                    onSubmit={handleSubmit}
                />
            </div>
        </div>
    );
}