import React, { createContext, useState, useContext } from "react";
import * as utils from "../utils.js";
import MyDatePicker from "../components/MyDatePicker.js";
import TextInput from "../components/TextInput.js";
import ButtonsFooter from "../components/ButtonsFooter.js";
import { useToast } from "./ToastContext.js";

const FilterContext = createContext();

const commentInputWrapper = {
    width: "100%",
    textAlign: "start",
    alignSelf: "stretch",
}

export function FilterProvider({ children }) {
    const [showPopup, setShowPopup] = useState(false);
    const [filters, setFilters] = useState({});
    const [values, setValues] = useState({});
    const [onSubmitFilters, setOnSubmitFilters] = useState(null);

    const {onError} = useToast();

    const onFilter = (filters, onSubmitFiltersCallback) => {
        setShowPopup(true);
        setFilters(filters);
        setOnSubmitFilters(() => onSubmitFiltersCallback);
    } 
    
    const hidePopup = () => {
        setShowPopup(false);
    }

    const onSubmit = async () => {
        const result = await onSubmitFilters(values);
        if(result !== false) {
            hidePopup();
        }
    }

    const handleInputChange = (change) => {
        if(typeof change !== 'object' || change === null) {
            return onError(`Internal error. Invalid form change object: ${JSON.stringify(change)}`)
        }

        const nextValues = ({ ...values, ...change });
        if (!utils.isEmpty(nextValues)) {
            setValues(nextValues);
        }
    };

    return (
        <FilterContext.Provider value={{ onFilter }}>
            {children}
            {showPopup && (
                <div className="modal-overlay">
                    <div className="modal-box">
                        <h2>Filters</h2>
                        
                        {Object.entries(filters).map(([name, type]) => {
                            return (
                                <React.Fragment key={`filter-${name}`}>
                                    {type === "date" ? (
                                        <MyDatePicker 
                                            name={name} 
                                            date={values[name]} 
                                            onChange={handleInputChange}
                                            useTime={false}
                                        />
                                    ) : type === "string" ? (
                                        <div style={commentInputWrapper}>
                                            <TextInput 
                                                type="text"
                                                name={name}
                                                label={utils.capitalizeWords(name)}
                                                value={values[name]}
                                                onChange={handleInputChange}
                                            />
                                        </div>
                                    ) : (<div><p>Hello</p></div>)}  
                                </React.Fragment>
                            );
                        })}
                        <ButtonsFooter submitEnabled={true} onCancel={hidePopup} onSubmit={onSubmit} />
                    </div>
                </div>
            )}
        </FilterContext.Provider>
    );
}

export function useFilters() {
    return useContext(FilterContext);
}
