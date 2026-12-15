import React, { useEffect, useState } from "react";
import * as expenseService from "../services/expenseService.js";
import * as utils from "../utils.js";
import "./ExpenseList.css";
import { useToast } from "../context/ToastContext.js";
import { useSuccessNotification } from "../context/SuccessContext.js";
import { useConfirmationModal } from "../context/ConfirmationContext.js";
import ExpenseComponent from "./ExpenseComponent.js";

export default function ExpenseList({ context, title, filter, expand, subscribe, reload }) {
    const [filterInternal, setFilterInternal] = useState(filter);
    const [expenses, setExpenses] = useState([]);
    const [loading, setLoading] = useState(false);
    const [lastUpdate, setLastUpdate] = useState(null);
    const [expand_, setExpand] = useState(expand || false);

    const { onError } = useToast();
    const { onSuccess } = useSuccessNotification();
    const { onConfirm } = useConfirmationModal();

    const handleExpand = () => {
        if (expand_ === false && !subscribe) {
            fetchExpenses(filter);
        }
        setExpand(prev => !prev);
    }

    const handleRestore = async(expenseToRestore) => {
        if (!expenseToRestore || utils.isEmpty(expenseToRestore.id)) return;

        onConfirm(`Are you sure you want to restore expense ${expenseToRestore.id}?`, async () => {
            const result = await expenseService.restore(expenseToRestore, onError);

            if (result !== false) {
                if (subscribe) return;
                let newExpenses = utils.deepCopy(expenses);
                newExpenses = newExpenses.map((expense) => {
                    if(expense.id === expenseToRestore.id) {
                        return result; // result is updated record
                    }
                    else return expense;
                });
                
                setExpenses(newExpenses);
                reload();
                onSuccess();
            }
        });
    }

    const handleDeleteExpense = async (expenseToDelete) => {
        if (!expenseToDelete || utils.isEmpty(expenseToDelete.id)) return;

        onConfirm(`Are you sure you want to delete expense ${expenseToDelete.id}?`, async () => {
            let result = false;

            const softDelete = utils.isEmpty(expenseToDelete.deletedAt);

            // If the record has already been softly deleted, deleting again, will hard-delete it
            result = softDelete ? await expenseService.softRemove(expenseToDelete.id, onError) :
                await expenseService.remove(expenseToDelete.id, onError);
                
            if (result !== false) {
                if (subscribe) return;
                let newExpenses = utils.deepCopy(expenses);
                if(softDelete) {
                    newExpenses = newExpenses.map((expense) => {
                        if(expense.id === expenseToDelete.id) {
                            return result; // result is updated record which includes deletedAt field
                        } 
                        else return expense;
                    });
                } else {
                    newExpenses = newExpenses.filterInternal((expense) => expense.id !== expenseToDelete.id);
                }
                
                setExpenses(newExpenses);
                reload();
                onSuccess();
            }
        });
    }

    const fetchExpenses = async (filter_) => {
        setLoading(prev => !prev);
        const uploadedExpenses = await expenseService.get(filter_, onError);
        setExpenses(uploadedExpenses);
        setLoading(prev => !prev);
    }

    useEffect(() => {
        setFilterInternal(filter);

        if (subscribe) {
            const unsubscribe = expenseService.subscribe((liveExpenses) => {
                liveExpenses.sort((e1, e2) => e2.purchasedAt - e1.purchasedAt);
                setExpenses(liveExpenses);
                reload();
                setLastUpdate(utils.to_HHmm());
                setLoading(false);
            }, filter, onError);

            return () => {
                if (unsubscribe) unsubscribe();
            }
        } else {
            if (expand) fetchExpenses(filter);
        }
    }, [filter]);

    if (loading) {
        return (
            <p>Loading...</p>
        )
    }

    const showHeader = (!subscribe || (expenses && expenses.length > 0));

    return (<>
        {showHeader && (
            <div className="card-content">
                <h3
                    style={{ marginBottom: "0.5rem" }}
                    className={'list-group-header clickable-header'}
                    onClick={handleExpand}
                >
                    {title}

                    <div className='list-group-header-right'>
                        {lastUpdate && (<>
                            {subscribe && (
                                <span className='subscription-notification'>•</span>
                            )}
                            <div className='last-updated-info'>
                                Last updated {lastUpdate}
                            </div>
                        </>)}
                        <span className="expand-icon">
                            {expand_ ? ' ▼' : ' ▶'}
                        </span>
                    </div>
                </h3>
                {expand_ && (<>
                    {expenses.map((expense) => {
                        return (
                            <React.Fragment key={expense.id}>
                                <ExpenseComponent
                                    expense={expense}
                                    handleDelete={handleDeleteExpense}
                                    handleRestore={handleRestore}
                                    context={context}
                                />
                            </React.Fragment>
                        )
                    })}
                </>)}
            </div>
        )}
    </>);
}