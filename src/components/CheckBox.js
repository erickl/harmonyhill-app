import {useState} from "react";
import { Checkbox, FormControlLabel } from '@mui/material';
import Spinner from "./Spinner.js";

export default function CheckBox({label, checked, onClick}) {
    const [checkedInternal, setChecked] = useState(checked);
    const [loading, setLoading] = useState(false);

    const handleClick = async (state) => {
        setLoading(true);
        const result = await onClick(state);
        setLoading(false);
        return result !== false;
    }

    const checkBox = (<>
        {loading ? (
            <Spinner size={15} />
        ) : (    
            <Checkbox
                checked={checkedInternal}
                onChange={(e) => {
                    setChecked(async (prev) => {
                        const result = await handleClick(prev);
                        return result ? !prev : prev;
                    });
                }}
            />
        )}
    </>);

    return (
        <div style={{paddingLeft:"0.5rem"}}>
            <FormControlLabel
                onClick={(e) => e.stopPropagation()}
                // sx={{ display: 'flex', width: '100%', mt: 2 }}
                control={checkBox}
                // Don't want the label to be clickable, just the box
                label={""}
            />
            <span>
                {label}
            </span>
        </div>
    );
}