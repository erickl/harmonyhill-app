import React, { useState, useEffect } from 'react';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { useUserPermissions } from "../context/UserPermissionsContext.js";
import { useToast } from "../context/ToastContext.js";
import * as utils from "../utils.js";
import { motion } from "framer-motion";
import * as ActivityStatus from "../models/ActivityStatus.js";
import "./TaskAcceptButton.css";

export default function TaskAcceptButton({ taskDate, status, assignedTo, isAccepted, handleClick }) {
    const [isAccepted_, setIsAccepted] = useState(isAccepted);

    const { user } = useUserPermissions();
    const { onError } = useToast();

    const thisUserIsAssigned = user && (user.shortName === assignedTo || user.name === assignedTo);

    const handleClick_ = async (newIsAccepted) => {
        const result = await handleClick(newIsAccepted);
        if (result === false) return false;
        return true;
    }

    useEffect(() => {
        setIsAccepted(isAccepted);
    }, [isAccepted])

    return (
        <div>
            {thisUserIsAssigned && !isAccepted_ && (<>
                {(utils.isTomorrow(taskDate) || utils.isToday(taskDate)) ? (

                    <div className="footer-icon">
                        <motion.div
                            animate={{ scale: [1, 1.1, 1], opacity: [1, 0.5, 1] }}
                            transition={{ duration: 1.5, ease: "easeInOut", repeat: Infinity }}
                        >
                            <ThumbsUp
                                onClick={(e) => {
                                    e.stopPropagation();
                                    handleClick_(true);
                                }}
                            />
                        </motion.div>
                        <span>Accept task?</span>
                    </div>
                ) : (
                    <div className="footer-icon">
                        <ThumbsUp
                            onClick={(e) => {
                                e.stopPropagation();
                                onError("Only available from 1 day before, and if all activity info is provided");
                            }}
                        />
                        <span>Unavailable</span>
                    </div>
                )}
            </>)}

            {thisUserIsAssigned && isAccepted_ &&
                ActivityStatus.Started.equals(status) === false &&
                !utils.isPast(taskDate) && (

                    <div className="footer-icon">
                        <ThumbsDown
                            onClick={(e) => {
                                e.stopPropagation();
                                handleClick_(false);
                            }}
                        />
                        <p>Decline task?</p>
                    </div>
                )
            }
        </div>
    )
}