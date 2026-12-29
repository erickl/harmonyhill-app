
import React, { useState, useEffect } from 'react';
import * as mealService from "../services/mealService.js";
import * as activityService from "../services/activityService.js";
import * as userService from "../services/userService.js";
import * as utils from "../utils.js";
import ActivityForm from "./ActivityForm.js";
import MealForm from "./MealForm.js";
import ConfirmOrderModal from './ConfirmOrderModal.js';
import ButtonsFooter from './ButtonsFooter.js';
import "./EditPurchaseScreen.css";
import "../App.css";
import { useToast } from "../context/ToastContext.js";
import { useSuccessNotification } from "../context/SuccessContext.js";
import { useUserPermissions } from '../context/UserPermissionsContext.js';

const EditPurchaseScreen = ({ customer, activityToEdit, context, onSubmit }) => {

    // Show purchase summary and confirmation pop up modal
    const [showConfirm, setShowConfirm] = useState(false);
    const [activityMenuItem, setActivityMenuItem] = useState(null);
    const [readyToSubmit, setReadyToSubmit] = useState(false);
    const [loading, setLoading] = useState(true);
    const [validationError, setValidationError] = useState(null);
    const [validationWarning, setValidationWarning] = useState(null);

    const { onError, onWarning } = useToast();
    const { onSuccess } = useSuccessNotification();
    const { user } = useUserPermissions();

    const [formData, setFormData] = useState({
        startingAt: activityToEdit.startingAt,
        startingTime: activityToEdit.startingTime,
        category: activityToEdit.category,
        subCategory: activityToEdit.subCategory,
        displayName: activityToEdit.displayName,
        custom: activityToEdit.custom,
        comments: activityToEdit.comments,
        customerPrice: activityToEdit.customerPrice, // not editable for meals. Derived from the dishes' costs 
        provider: activityToEdit.provider,
        providerPrice: activityToEdit.providerPrice,
        needsProvider: activityToEdit.needsProvider,
        assignedTo: activityToEdit.assignedTo,
        assigneeAccept: activityToEdit.assigneeAccept,
        status: activityToEdit.status, // not editable. Edits automatically when provider is assigned  
        dishes: activityToEdit.dishes, // not null only for meal activities
        isFree: activityToEdit.isFree,
        changeDescription: activityToEdit.changeDescription,

        // No changes, so start out without needing review
        reviewer: activityToEdit.reviewer,
        reviewedAt: activityToEdit.reviewedAt,

        // Auxiliary data
        house: customer.house,
        guestCount: customer.guestCount,
        internal: activityToEdit.internal,
    });

    // Keeps track of what changed
    const changeRecord = {};

    const validateFormData = (newFormData) => {
        if (!activityToEdit) return;
        let validationResult = false;

        if (activityToEdit.category === "meal") {
            validationResult = mealService.validate(customer, newFormData, true, setValidationError, setValidationWarning);
        } else {
            validationResult = activityService.validate(customer, newFormData, true, setValidationError, setValidationWarning);
        }

        setReadyToSubmit(validationResult);
    }

    const recordChange = (change) => {
        for(const [key, value] of Object.entries(change)) {
            const oldVal = activityToEdit[key];
            if(utils.equals(value, oldVal) && utils.exists(changeRecord, key)) {
                delete changeRecord[key];
            } else {
                changeRecord[key] = [oldVal, value];
            }
        }
    }

    const handleFormDataChange = (change) => {
        if(typeof change !== 'object' || change === null) {
            return onError(`Internal error. Invalid form change object: ${JSON.stringify(change)}`)
        }

        context.setHasUnsavedChanges(true);

        const nextFormData = ({ ...formData, ...change });

        recordChange(change);

        // If the reviewer is editing, no need for a review by someone else
        if(user.name !== activityToEdit.reviewer) {
            const needsReview = activityService.needsReview(formData, changeRecord);

            // if the reviewer changed, force a new review
            if(needsReview || nextFormData.reviewer !== activityToEdit.reviewer) {
                if(nextFormData.reviewer === "N/A") nextFormData.reviewer = null;
                nextFormData.reviewedAt = null;
            } else {
                nextFormData.reviewedAt = activityToEdit.reviewedAt;
            }
        }

        if (!utils.isEmpty(nextFormData)) {
            setFormData(nextFormData);
        }

        validateFormData(nextFormData);
    };

    const handleEditPurchaseSubmit = async () => {
        try {
            // If user already accepted the task, get and display change description
            // Or if the user didn't see the existing change yet, and now there's another change, add to the existing change
            if (formData.assigneeAccept || !utils.isEmpty(formData.changeDescription)) {
                // If the assignee herself is changing the data, no need to accept the task change again
                if (user.name !== formData.assignedTo) {
                    formData.changeDescription = activityService.getChangeDescription(activityToEdit, formData);
                }
            }
            formData.assigneeAccept = formData.assigneeAccept && utils.isEmpty(formData.changeDescription);

            let editActivitySuccess = null;
            if (activityToEdit.category === "meal") {
                editActivitySuccess = await mealService.update(customer, activityToEdit, formData, onError);
            } else {
                editActivitySuccess = await activityService.update(customer, activityToEdit, formData, onError);
            }

            if (editActivitySuccess) {
                onSuccess();
                context.onClose();
                if (onSubmit) {
                    onSubmit(editActivitySuccess);
                }
            } else {
                setShowConfirm(false);
            }
        } catch (error) {
            onError(`Unexpected error while trying to update meal: ${error.message}`);
        }
    };

    useEffect(() => {
        setLoading(true);

        const fetchActivityMenuItemData = async () => {
            const menuItem = await activityService.getActivityType(activityToEdit);
            setActivityMenuItem(menuItem);
            setLoading(false);
            if (!menuItem) {
                return onError(`Can't find any information on the activity type '${activityToEdit.displayName}'`);
            }

            // If there isn't a reviewer already, and it's not required, mark N/A
            if(!activityService.requiresPeerReview(menuItem) && !utils.exists(formData, "reviewer")) {
                handleFormDataChange({ reviewer: "N/A", reviewedAt: "N/A" });
            } else {
                // handleFormDataChange runs validation, if the above IF runs
                validateFormData(formData);
            }
        };

        fetchActivityMenuItemData();

        // If both date and time are set (i.e. time not TBD), and start time is in the past:
        const isPast = (utils.isDate(formData.startingAt) && utils.isBeforeToday(formData.startingAt)) || (utils.isDate(formData.startingTime) && utils.isPast(formData.startingAt));
        if (isPast) {
            onWarning(`You are editing an ongoing or old activity (started ${utils.to_yyMMddHHmm(formData.startingAt, "/")})`)
        }
    }, []);

    // --- Render activityToEdit form or meal selection
    if (!activityToEdit) {
        return (<div>
            <p>Database error: Cannot find activityToEdit</p>
        </div>)
    }

    if (loading) {
        return (
            <div className="fullscreen">
                <div className="card-header">
                    <h2 className="card-title">Loading Customers...</h2>
                </div>
                <div className="card-content">
                    <p>Loading customer data...</p>
                </div>
            </div>
        );
    }

    if (activityMenuItem) {
        return (
            <div className="fullscreen">
                <div className="card-header">
                    <h3 className="card-title">
                        <span className="ml-2">Edit {activityToEdit.displayName} ({activityToEdit.startingAt_ddMMM})</span>
                    </h3>
                    <div className="add-purchase-customer-details">
                        <span>
                            <strong>{customer.name}, in {utils.capitalizeWords(customer.house)}</strong>
                        </span>
                        <span>
                            {utils.to_ddMMM(customer.checkInAt)} - {utils.to_ddMMM(customer.checkOutAt)}
                        </span>
                    </div>
                </div>
                <div className="card-content">
                    {/* Display meal purchase form */}
                    {activityToEdit.category === "meal" ? (
                        <MealForm
                            context={context}
                            selectedActivity={activityMenuItem}
                            formData={formData}
                            handleFormDataChange={handleFormDataChange}
                        />
                        // Display form for all other activities
                    ) : (
                        <ActivityForm
                            context={context}
                            selectedActivity={activityMenuItem}
                            formData={formData}
                            handleFormDataChange={handleFormDataChange}
                        />
                    )}
                </div>

                {/* Confirm meal selection before submitting to database */}
                {showConfirm && (
                    <ConfirmOrderModal
                        selected={formData.dishes}
                        onCancel={() => setShowConfirm(false)}
                        onConfirm={handleEditPurchaseSubmit}
                    />
                )}

                {(validationWarning && <p className="validation-warning">{`Warning: ${validationWarning}`}</p>)}
                {(validationError && <p className="validation-error">{`Error: ${validationError}`}</p>)}

                <ButtonsFooter
                    onCancel={context.onClose}
                    onSubmit={() => setShowConfirm(true)}
                    submitEnabled={readyToSubmit}
                />
            </div>
        )
    }
};

export default EditPurchaseScreen;
