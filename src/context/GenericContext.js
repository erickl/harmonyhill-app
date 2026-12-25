import React, { createContext, useState, useContext } from "react";
import * as utils from "../utils.js";
import { XIcon } from 'lucide-react';
import './GenericContext.css';

const GenericContext = createContext();

export function GenericProvider({ children }) {
    const [header, setHeader] = useState(null);
    const [data, setData] = useState(null);

    const onDisplayPopup = (header, data) => {
        setHeader(header);
        setData(data);
    }
    
    const hidePopup = () => {
        setHeader(null);
        setData(null);
    }

    return (
        <GenericContext.Provider value={{ onDisplayPopup, hidePopup }}>
            {children}
            {data && (
                <div className="modal-overlay" onClick={(e) => {
                    // Clicks outside the box close the popup
                    if(e.target === e.currentTarget) hidePopup();
                }}>
                    <div className="modal-box generic-popup">
                        <XIcon
                            className="generic-popup-close"
                            onClick={hidePopup}
                        />
                        <h2 className="generic-popup-header">
                            {header}
                        </h2>
                        <div className="generic-popup-content">
                            {data}
                        </div>
                    </div>
                </div>
            )}
        </GenericContext.Provider>
    );
}

export function useGenericModal() {
    const context = useContext(GenericContext);
    return context;
}
