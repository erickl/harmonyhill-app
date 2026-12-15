
import React, { useEffect, useState } from "react";
import * as incomeService from "../services/incomeService.js";
import * as utils from "../utils.js";
import "./IncomeList.css";
import { useToast } from "../context/ToastContext.js";
import { useSuccessNotification } from "../context/SuccessContext.js";
import { useConfirmationModal } from "../context/ConfirmationContext.js";
import IncomeComponent from "./IncomeComponent.js";

export default function IncomeList({ context, title, filter, expand, subscribe, reload }) {
    const [incomes, setIncomes] = useState([]);
    const [loading, setLoading] = useState(false);
    const [lastUpdate, setLastUpdate] = useState(null);
    const [expand_, setExpand] = useState(expand || false);

    const { onError } = useToast();
    const { onSuccess } = useSuccessNotification();
    const { onConfirm } = useConfirmationModal();

    const handleExpand = () => {
        if (expand_ === false && !subscribe) {
            fetchIncomes(filter);
        }
        setExpand(prev => !prev);
    }

    const handleDeleteIncome = async (incomeToDelete) => {
        if (!incomeToDelete || utils.isEmpty(incomeToDelete.id)) return;

        onConfirm(`Are you sure you want to delete income ${incomeToDelete.id}?`, async () => {
            let result = false;

            const softDelete = utils.isEmpty(incomeToDelete.deletedAt);

            // If the record has already been softly deleted, deleting again, will hard-delete it
            result = softDelete ? await incomeService.softRemove(incomeToDelete.id, onError) : 
                await incomeService.remove(incomeToDelete.id, onError);

            if (result !== false) {
                if (subscribe) return;
                let newIncomes = utils.deepCopy(incomes);

                if(softDelete) {
                    newIncomes = newIncomes.map((income) => {
                        if(income.id === incomeToDelete.id) {
                            return result; // result is updated record which includes deletedAt field
                        } 
                        else return income;
                    });
                } else {
                    newIncomes = newIncomes.filterInternal((income) => income.id !== incomeToDelete.id);
                }

                setIncomes(newIncomes);
                reload();
                onSuccess();
            }
        });
    }

    const handleRestore = async(incomeToRestore) => {
        if (!incomeToRestore || utils.isEmpty(incomeToRestore.id)) return;

        onConfirm(`Are you sure you want to restore income ${incomeToRestore.id}?`, async () => {
            const result = await incomeService.restore(incomeToRestore, onError);

            if (result !== false) {
                if (subscribe) return;
                let newIncomes = utils.deepCopy(incomes);
                newIncomes = newIncomes.map((income) => {
                    if(income.id === incomeToRestore.id) {
                        return result; // result is updated record
                    }
                    else return income;
                });
                setIncomes(newIncomes);
                reload();
                onSuccess();
            }
        });
    }

    const fetchIncomes = async () => {
        setLoading(prev => !prev);
        const uploadedIncomes = await incomeService.get(filter, onError);
        setIncomes(uploadedIncomes);
        setLoading(prev => !prev);
    }

    useEffect(() => {
        if (subscribe) {
            const unsubscribe = incomeService.subscribe((liveIncomes) => {
                liveIncomes.sort((e1, e2) => e2.receivedAt - e1.receivedAt);
                setIncomes(liveIncomes);
                setLastUpdate(utils.to_HHmm());
                reload();
                setLoading(false);
            }, filter, onError);

            return () => {
                if (unsubscribe) unsubscribe();
            }
        } else {
            if (expand) fetchIncomes();
        }
    }, [filter]);

    if (loading) {
        return (
            <p>Loading...</p>
        )
    }

    const showHeader = (!subscribe || (incomes && incomes.length > 0));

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
                    {incomes.map((income) => {
                        return (
                            <React.Fragment key={income.id}>
                                <IncomeComponent
                                    income={income}
                                    handleDelete={handleDeleteIncome}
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