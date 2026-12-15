import React, { createContext, useState, useContext } from "react";
import * as utils from "../utils.js";

const GenericContext = createContext();

export function GenericProvider({ children }) {
    const [header, setHeader] = useState(null);
    const [data, setData] = useState(null);
    const [hideOnClick, setHideOnClick] = useState(true);

    const onDisplayPopup = (header, data, hideOnClick = true) => {
        setHeader(header);
        setData(data);
        setHideOnClick(hideOnClick);
    }
    
    const hidePopup = () => {
        setHeader(null);
        setData(null);
    }

    return (
        <GenericContext.Provider value={{ onDisplayPopup, hidePopup }}>
            {children}
            {data && (
                <div className="modal-overlay" onClick={() => {
                    if(hideOnClick) hidePopup();
                }}>
                    <div className="modal-box">
                        <h2>{header}</h2>
                        <div style={{ textAlign: 'left' }}>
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
