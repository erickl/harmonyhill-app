import React, { useState, useEffect } from 'react';
import "./ActivityForm.css";
import MyDatePicker from "./MyDatePicker.js";
import ProviderDropdown from "./ProviderDropdown.js";
import * as utils from "../utils.js";
import * as userService from "../services/userService.js";
import TextInput from './TextInput.js';
import { useToast } from "../context/ToastContext.js";
import MultipleChoiceList from './MultipleChoiceList.js';
import { Checkbox, FormControlLabel } from '@mui/material';
import {useUserPermissions} from "../context/UserPermissionsContext.js";

export default function ActivityForm({ context, selectedActivity, formData, handleFormDataChange }) {
    const [teamMembers, setTeamMembers] = useState([]);

    const custom = selectedActivity ? selectedActivity.subCategory === "custom" || selectedActivity.custom === true : false;

    const { onError } = useToast();
    const {user, users, permissions} = useUserPermissions();

    const onProviderSelect = (provider) => {
        const name = provider ? provider.name : '';
        const price = provider ? provider.price : 0;
        handleFormDataChange({
            "provider": name,
            "providerPrice": price,
        });
    }

    const onSetNeedsProviderChecked = (checked) => {
        handleFormDataChange({"needsProvider": checked});
    }

    const onReviewerSelect = (fieldName, reviewer) => {
        let name = null;
        if (!reviewer) return;

        if (Array.isArray(reviewer) && reviewer.length > 0) {
            name = reviewer[0];
        } else if (utils.exists(reviewer, "name")) {
            name = reviewer.name;
        } else {
            name = reviewer;
        }

        handleFormDataChange({[fieldName]: name, reviewedAt : null});
    }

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

        handleFormDataChange({[fieldName]: name});
    }

    const statuses = {
        "pending guest confirmation": { "name": "Pending Guest Confirmation" },
        "guest confirmed": { "name": "Guest Confirmed" },
    };

    const onGuestConfirmed = (checked) => {
        if (checked) {
            if (formData.status === "pending guest confirmation") {
                handleFormDataChange({"status": "guest confirmed"});
            }
        } else {
            // If status is further along, e.g. "started" or "completed", no sense in letting it go back to "pending"
            if (formData.status === "guest confirmed") {
                handleFormDataChange({"status": "pending guest confirmation"});
            }
        }
    }

    // Transform object from {"Rena": 500000}  to  {"Rena - Rp 500000": {"name": Rena, "price": 500000}}
    const providers = selectedActivity ? Object.entries(selectedActivity.providerPrices).reduce((m, activity) => {
        const name = utils.capitalizeWords(activity[0]);
        //const price = utils.formatDisplayPrice(activity[1], true);
        m[`${name}`] = { "name": name, "price": activity[1] };
        return m;
    }, {}) : [];

    useEffect(() => {
        const fetchTeamMembers = async () => {
            const teamMembers = await userService.getUsers();
            const formattedTeamMembers = teamMembers.reduce((m, teamMember) => {
                m[teamMember.name] = teamMember;
                return m;
            }, {})
            setTeamMembers(formattedTeamMembers);
        };

        fetchTeamMembers();
    }, []);

    const reviewers = Object.keys(teamMembers).filter((r) => {
        // Cannot select activity creator as the reviewer
        if(selectedActivity.createdBy) {
            return r !== selectedActivity.createdBy;
        // If this activity is being created now, not edited, you cannot select yourself (as you are the creator)
        } else {
            return r !== user.name;
        }
    });

    return (
        <div className='card-content'>
            <h3>Confirm Purchase Details:</h3>

            {selectedActivity.description && (
                <div>
                    <h4 style={{ marginBottom: '0.25rem' }}>Description</h4>
                    <p style={{ marginTop: '0' }}>{selectedActivity.description}</p>
                </div>
            )}

            {selectedActivity.instructions && (
                <div>
                    <h4 style={{ marginBottom: '0.25rem' }}>Instructions</h4>
                    <p style={{ marginTop: '0' }}>{selectedActivity.instructions}</p>
                </div>
            )}

            <TextInput
                type="text"
                name="displayName"
                label={"Name"}
                value={formData.displayName}
                onChange={handleFormDataChange}
            />

            <TextInput
                type="amount"
                name="customerPrice"
                label={"Customer Price"}
                value={formData.customerPrice}
                onChange={handleFormDataChange}
            />

            <FormControlLabel
                sx={{ display: 'flex', width: '100%', mt: 2 }}
                control={
                    <Checkbox
                        checked={formData["status"] !== "pending guest confirmation"}
                        onChange={(e) => {
                            onGuestConfirmed(e.target.checked);
                        }}
                    />
                }
                label="Guest confirmed?"
            />

            {/* (External) providers are not needed for activities organized by internal staff */}
            {(selectedActivity.internal !== true || custom === true) && (<>
                {formData.needsProvider !== false && (

                    <div className="provider-row">
                        <div className="provider-name">
                            <TextInput
                                type="text"
                                name="provider"
                                label={"Provider"}
                                value={formData.provider}
                                onChange={handleFormDataChange}
                            />
                        </div>

                        <div className="provider-price">
                            <TextInput
                                type="amount"
                                name="providerPrice"
                                label={"Provider Price"}
                                value={formData.providerPrice}
                                onChange={handleFormDataChange}
                            />
                        </div>

                        {!utils.isEmpty(providers) && (
                            <div className="last-child">
                                <ProviderDropdown
                                    currentName={formData.provider}
                                    currentPrice={formData.providerPrice}
                                    label={"Providers"}
                                    options={providers}
                                    onSelect={onProviderSelect}
                                />
                            </div>
                        )}
                    </div>
                )}

                <FormControlLabel
                    sx={{ display: 'flex', width: '100%', mt: 0, mb: 2 }}
                    control={
                        <Checkbox
                            checked={formData.needsProvider === true}
                            onChange={(e) => {
                                onSetNeedsProviderChecked(e.target.checked)
                            }}
                        />
                    }
                    label="Needs provider?"
                />
            </>)}

            <MyDatePicker
                name={"startingAt"}
                label="Start"
                date={formData.startingAt}
                time={formData.startingTime}
                onChange={handleFormDataChange}
            />

            <TextInput
                type="text"
                name="comments"
                label={"Comments"}
                value={formData.comments}
                onChange={handleFormDataChange}
            />

            <MultipleChoiceList
                label={"Assign to team member"}
                name={"assignedTo"}
                current={formData.assignedTo}
                options={Object.keys(teamMembers)}
                onSelect={onTeamMemberSelect}
                maxSelect={1}
            />

            {context.enableGuestOrderPeerReviews && (
                <div className="purchase-form-group">
                    <MultipleChoiceList
                        current={formData.reviewer}
                        label={`Select someone to review your input${formData.reviewer === "N/A" ? " (optional)" : ""}`}
                        name={"reviewer"}
                        options={reviewers}
                        onSelect={onReviewerSelect}
                        maxSelect={1}
                    />
                </div>
            )}        
        </div>
    );
}
