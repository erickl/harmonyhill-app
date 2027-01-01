import React, { useState, useEffect } from 'react';
import * as utils from "../utils.js";
import * as ledgerService from "../services/ledgerService.js";
import { useToast } from "../context/ToastContext.js";
import { useSuccessNotification } from '../context/SuccessContext.js';
import MultipleChoiceList from './MultipleChoiceList.js';
import * as bookingService from "../services/bookingService.js";
import PdfViewer from './PdfViewer.js';
import CardHeader from './CardHeader.js';
import Spinner from './Spinner.js';

export default function AdminScreen({ context }) {
    const { onError } = useToast();
    const {onSuccess} = useSuccessNotification();

    const [testCustomer, setTestCustomer] = useState(null);
    const [showInvoice, setShowInvoice] = useState(false);
    const [assigned, setAssigned] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const getTestCustomer = async () => {
            //const thisTestCustomer = await bookingService.getOne("250916-hh-Diana-Fehling");
            const customers = await bookingService.get();
            
            setTestCustomer(customers[0]);
        }
        getTestCustomer();
    }, []);

    const handleCloseMonth = async() => {
        setLoading(true);
        const result = await ledgerService.closeMonth(onError);
        if(result !== false) {
            onSuccess();
        }
        setLoading(false);
    }

    return (
        <div  className="fullscreen">
            <CardHeader 
                context={context}
                title={"Admin"}
            />
            <button onClick={handleCloseMonth}>
                Close month
            </button>
            {loading && (
                <Spinner />
            )}

            <button onClick={(e) => {
                context.onNavigate('add-activity', {booking: testCustomer});
            }}>
                Test new activity selector
            </button>
        </div>
    );
}
