import React, { useState, useLayoutEffect, useRef } from 'react';
import * as utils from "../utils.js";
import "./ActivitiesAllLists.css";
import ActivitiesList from './ActivitiesList.js';
import ActivitiesByDate from './ActivitiesByDate.js';
import * as userService from "../services/userService.js";
import { useUserPermissions } from '../context/UserPermissionsContext.js';

export default function ActivitiesAllLists({ context, customer, includeTodos, includeSubTasks }) {
    const [expandIssues, setExpandIssues] = useState(true);
    const [expandPrevious, setExpandPrevious] = useState(false);
    const [expandNextWeek, setExpandNextWeek] = useState(true);
    const [expandFuture, setExpandFuture] = useState(false);

    const scrollToRef = useRef(null);

    const { permissions } = useUserPermissions();

    let from = null;
    let to = null;

    // useLayoutEffect(() => {
    //     scrollToRef.current?.scrollIntoView({behavior:"auto", block:"center"});
    // }, []);


    // If customer != null, no need for a date range => Need to see all customer's activities
    if (!customer) {
        const userCanSeeAllBookings = permissions.isManagerOrAdmin;

        from = userCanSeeAllBookings ? utils.now(-7) : utils.now(-2);
        from = from.startOf('day');

        to = userCanSeeAllBookings ? utils.now(30) : utils.now(7);
        to = to.endOf('day');
    } else {
        from = customer.checkInAt.startOf('day');
        to = customer.checkOutAt.endOf('day');
    }

    return (
        <div className="card-content">
            <h3
                style={{ marginBottom: "0px" }}
                className={'activity-list-group-header clickable-header'}
                onClick={() => setExpandPrevious(prev => !prev)}
            >
                Previous

                <span className="expand-icon">
                    {expandPrevious ? ' ▼' : ' ▶'}
                </span>
            </h3>

            {/* Past activities */}
            {expandPrevious && (
                <ActivitiesList
                    context={context}
                    from={from}
                    to={utils.today(-1).endOf('day')}
                    customer={customer}
                    includeTodos={includeTodos}
                    includeSubTasks={includeSubTasks}
                />
            )}

            {/* <div ref={scrollToRef}></div> */}
            {/* Activities with issue flags */}
            <ActivitiesByDate 
                context={context} 
                customer={customer}
                date1={utils.beginning()}
                date2={utils.end()}
                filter={{issues:true}}
                includeTodos={true}
            />

            {/* Activities to be reviewed */}
            {context.enableGuestOrderPeerReviews && (
                <ActivitiesByDate
                    context={context} 
                    customer={customer} 
                    subscribe={true}
                    filter={{reviewedAt: null, activitiesOnly: true}}
                />
            )}

            {/* Overdue: Incomplete activities from yesterday or before */}
            <ActivitiesByDate 
                context={context} 
                customer={customer} 
                filter={{completed: false}}
                subscribe={true}
                date2={utils.today(-1)}
                includeTodos={includeTodos}
                includeSubTasks={includeSubTasks}
            />

            {customer && (
                // Any activities scheduled before checkin
                <ActivitiesByDate
                    context={context}
                    customer={customer}
                    date2={customer.checkInAt.plus({days:-1}).endOf('day')}
                />
            )}

             {/* Today's activities */}
            <ActivitiesByDate 
                context={context} 
                customer={customer}
                date1={utils.today()}
                date2={utils.today().endOf('day')}
                includeTodos={includeTodos}
                subscribe={true}
                includeSubTasks={includeSubTasks}
            />

            {/* Activities without date (i.e unscheduled) */}
            <ActivitiesByDate 
                context={context} 
                customer={customer} 
                subscribe={true}
                date={null} 
            />

            {/* Next week */}
            <h3
                style={{ marginBottom: "0px" }}
                className={'activity-list-group-header clickable-header'}
                onClick={() => setExpandNextWeek(prev => !prev)}
            >
                Next 7 Days

                <span className="expand-icon">
                    {expandNextWeek ? ' ▼' : ' ▶'}
                </span>
            </h3>

            {expandNextWeek && (
                <ActivitiesList
                    context={context}
                    from={utils.today(1)}
                    to={utils.today(7)}
                    customer={customer}
                    includeTodos={includeTodos}
                    includeSubTasks={includeSubTasks}
                />
            )}

            {/* Future activities */}
            <h3
                style={{ marginBottom: "0px" }}
                className={'activity-list-group-header clickable-header'}
                onClick={() => setExpandFuture(prev => !prev)}
            >
                Future

                <span className="expand-icon">
                    {expandFuture ? ' ▼' : ' ▶'}
                </span>
            </h3>

            {expandFuture && (
                <ActivitiesList
                    context={context}
                    from={utils.today(7+1)}
                    to={to}
                    customer={customer}
                    includeTodos={includeTodos}
                />
            )}

            {customer && (
                // Any activities scheduled after checkout 
                <ActivitiesByDate
                    context={context}
                    customer={customer}
                    date1={customer.checkOutAt.plus({days:1}).startOf('day')}
                />
            )}
        </div>
    );
}
