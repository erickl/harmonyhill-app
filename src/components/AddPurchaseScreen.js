import React, { useState, useEffect } from 'react';
import * as activityService from '../services/activityService.js';
import * as mealService from '../services/mealService.js';
import * as utils from '../utils.js';
import "./AddPurchaseScreen.css";
import ActivityForm from "./ActivityForm.js";
import MealForm from "./MealForm.js";
import ConfirmOrderModal from './ConfirmOrderModal.js';
import ButtonsFooter from './ButtonsFooter.js';
import { useToast } from "../context/ToastContext.js";
import { useUserPermissions } from '../context/UserPermissionsContext.js';
import { useSuccessNotification } from "../context/SuccessContext.js";
import * as ActivityStatus from "../models/ActivityStatus.js";

const AddPurchaseScreen = ({ customer, context }) => {

    // Show purchase summary and confirmation pop up modal
    const [showConfirm, setShowConfirm] = useState(false);
    const [readyToSubmit, setReadyToSubmit] = useState(false);

    const [validationError, setValidationError] = useState(null);
    const [validationWarning, setValidationWarning] = useState(null);

    // State to track the currently selected activity (for the purchase form)
    const [selectedActivity, setSelectedActivity] = useState(null);

    // State to track the currently selected category
    const [selectedCategory, setSelectedCategory] = useState(null);

    // State to hold the menu items (activities)
    const [categories, setCategories] = useState([]);
    const [activityMenuItems, setActivityMenuItems] = useState([]);

    const [loadingMenu, setLoadingMenu] = useState(true); // to indicate when data is being fetched

    const { onError, onWarning } = useToast();
    const { onSuccess } = useSuccessNotification();
    const {permissions} = useUserPermissions();

    const initialForm = {
        startingAt: null, // important for Luxon Date time to reset to null, not empty string
        startingTime: null,
        comments: '',
        customerPrice: 0,
        displayName: selectedActivity ? selectedActivity.displayName : "",
        custom: false,
        provider: '',
        providerPrice: 0,
        needsProvider: false,
        assignedTo: '',
        isFree: false,
        dishes: [], // only not null when ordering meals, null for all other activities
        status: ActivityStatus.GuestConfirmed.name,
        statusCode: ActivityStatus.GuestConfirmed.code,
        reviewer: '', //permissions.isAdmin || !context.enableGuestOrderPeerReviews ? "-" : "",
        reviewedAt: null,//permissions.isAdmin || !context.enableGuestOrderPeerReviews ? utils.now() : null,

        // Auxiliary data
        house: customer.house,
        guestCount: customer.guestCount,
        internal: false,
    };

    // State for the purchase form data
    const [formData, setFormData] = useState(initialForm);

    const handleCategorySelection = async (category) => {
        setSelectedCategory(category);

        const formResetData = { ...(initialForm || {}) };

        if (category == null) {
            setSelectedCategory(null);
            setFormData(formResetData);
            return;
        }
    }

    const handleActivitySelection = async (activityType) => {
        setSelectedActivity(activityType);

        const formResetData = { ...(initialForm || {}) };

        if (activityType == null) {
            setSelectedCategory(null);
            setFormData(formResetData);
            return;
        }

        if (selectedCategory == null) {
            onError(`Error: subCategory ${activityType.subCategory} selected without a category`);
        }

        const initialActivityData = await activityService.getInitialActivityData(activityType);

        handleFormDataChange("_batch", initialActivityData);
    }

    const handleActivityPurchase = async () => {
        let addActivityResult = false;

        formData.category = selectedCategory;
        formData.subCategory = selectedActivity.subCategory;

        if (selectedActivity.category === "meal") {
            addActivityResult = await mealService.addMeal(customer, formData, onError);
        } else {
            addActivityResult = await activityService.add(customer, formData, onError);
        }

        if (addActivityResult !== false) {
            onSuccess();
            handleCategorySelection(null);
            handleActivitySelection(null);
            setShowConfirm(false)
            context.onClose();
        }
    }

    const onSubmit = async () => {
        setShowConfirm(true);
    };

    const handleCancelConfirm = () => {
        setShowConfirm(false);
    };

    const validateFormData = (newFormData) => {
        if (!selectedActivity) return;

        let validationResult = false;
        if (selectedActivity.category === "meal") {
            validationResult = mealService.validate(customer, newFormData, false, setValidationError, setValidationWarning);
        } else {
            validationResult = activityService.validate(customer, newFormData, false, setValidationError, setValidationWarning);
        }

        setReadyToSubmit(validationResult);
    }

    const handleFormDataChange = (name, value, type) => {
        context.setHasUnsavedChanges(true);

        let nextFormData = {};

        if (name === "_batch" && typeof value === 'object' && value !== null) {
            nextFormData = ({ ...formData, ...value });
        }
        // Special handling for price to ensure it's a number
        // Special handling for price: Convert to number after removing non-digit characters
        else if (type === 'amount') {
            nextFormData = { ...formData, [name]: utils.cleanNumeric(value) };
        } else {
            nextFormData = { ...formData, [name]: value };
        }
        if (!utils.isEmpty(nextFormData)) {
            setFormData(nextFormData);
        }

        validateFormData(nextFormData);
    };

    useEffect(() => {
        validateFormData(initialForm);
    }, [selectedActivity]);

    // fetch the menu items when the component mounts or customerID changes (ensuring updates come through without restarting the app)
    // fetching sub categories to choose from
    useEffect(() => {
        const load = async () => {
            // Only fetch if a customer is provided, as the screen is for adding purchases for a customer
            if (!customer) {
                setLoadingMenu(false);
                return;
            }
            setLoadingMenu(true); // Set loading to true before fetching

            try {
                const activityMenuData = await activityService.getActivityTypes({ "house": customer.house });
                let categories = activityMenuData.map(item => item.category);
                // getActivityTypes() gets all sub categories (e.g. lunch, dinner), so a category (e.g. meal) can occur multiple times
                categories = Array.from(new Set(categories));

                setCategories(categories);
                setActivityMenuItems(activityMenuData);
                setLoadingMenu(false);
            } catch (err) {
                onError(`Failed to fetch menu: ${err.message}`);
                setLoadingMenu(false);
            }
        }

        load();
    }, [customer?.id]);

    if (loadingMenu) {
        return (
            <div className="fullscreen">
                <div className="card-content">
                    <p>Loading menu items...</p>
                </div>
            </div>
        );
    }

    // --- Render activity form or meal selection
    if (selectedActivity) {
        return (
            <div className="fullscreen">
                <div className="card-header">
                    <h3 className="card-title">
                        <span className="ml-2">Add Purchase: {formData.displayName}</span>
                    </h3>
                    <h4>{customer.name}, in {utils.capitalizeWords(customer.house)}</h4>
                </div>
                <div className="card-content">
                    {/* Display meal purchase form */}
                    {selectedActivity.category === "meal" ? (
                        <MealForm
                            context={context}
                            selectedActivity={selectedActivity}
                            formData={formData}
                            handleFormDataChange={handleFormDataChange}
                        />
                        // Display form for all other activities
                    ) : (
                        <ActivityForm
                            context={context}
                            selectedActivity={selectedActivity}
                            formData={formData}
                            handleFormDataChange={handleFormDataChange}
                            custom={selectedActivity.subCategory === "custom"}
                        />
                    )}
                </div>

                {/* Confirm meal selection before submitting to database */}
                {showConfirm && (
                    <ConfirmOrderModal
                        selected={formData.dishes}
                        onCancel={handleCancelConfirm}
                        onConfirm={handleActivityPurchase}
                    />
                )}

                {(validationWarning && <p className="validation-warning">{`Warning: ${validationWarning}`}</p>)}
                {(validationError && <p className="validation-error">{`Error: ${validationError}`}</p>)}

                <ButtonsFooter
                    onCancel={() => handleActivitySelection(null)}
                    onSubmit={onSubmit}
                    submitEnabled={readyToSubmit}
                />
            </div>
        )
    }

    // --- Render Activities within Selected Category ---
    if (selectedCategory) {
        const filteredItems = activityMenuItems.filter(item => item.category === selectedCategory);

        return (
            <div className="fullscreen">
                <div className="card-header">
                    <h2 className="card-title">
                        <span className="ml-2">Choose Activity</span>
                    </h2>
                </div>
                <div className="card-content">
                    <h3>Items in {selectedCategory}:</h3>
                    {filteredItems.length > 0 ? (
                        <div className="activity-button-container">
                            {filteredItems.map((item) => {
                                const itemLabel = utils.capitalizeWords(item.subCategory.replace(/-/g, " "));
                                return (
                                    <div key={`${item.category}-${item.subCategory}-wrapper`}>
                                        <button
                                            key={`${item.category}-${item.subCategory}`}
                                            className="button activity-button"
                                            onClick={() => {
                                                handleActivitySelection(item)
                                            }}
                                        >
                                            {itemLabel} <br></br>
                                            {item.customerPrice !== 0 && (<>{utils.formatDisplayPrice(item.customerPrice, true)}</>)}
                                        </button>
                                    </div>
                                )
                            })}
                        </div>
                    ) : (
                        <p>No items found in this category.</p>
                    )}
                </div>
                <div>
                    <button type="button" onClick={() => handleCategorySelection(null)} className="cancel-button">
                        Back to categories
                    </button>
                </div>
            </div>
        )
    }

    // --- Render Category Buttons (default view) ---
    return (
        <div className="fullscreen">
            <div className="card-header">
                <h2 className="card-title">Add Purchase for {customer ? customer.name : 'Customer'}</h2>
            </div>
            <div className="card-content">
                <h3>Select a Category:</h3>
                {categories.length > 0 ? (
                    <div className="category-buttons-container">
                        {categories.map((category) => (
                            <div key={category}>
                                <button
                                    className="category-button"
                                    onClick={() => handleCategorySelection(category)}
                                >
                                    {utils.capitalizeWords(category)}
                                </button>
                            </div>
                        ))}
                    </div>
                ) : (
                    <p>No categories available.</p>
                )}
            </div>

            <div>
                <button type="button" onClick={context.onClose} className="cancel-button">Cancel</button>
            </div>
        </div>
    );
};

export default AddPurchaseScreen;
