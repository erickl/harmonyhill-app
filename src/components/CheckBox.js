import {useState} from "react";
import { Checkbox, FormControlLabel } from '@mui/material';
import Spinner from "./Spinner.js";

export default function CheckBox({label, checked, onClick}) {
    const [checkedInternal, setChecked] = useState(checked);
    const [loading, setLoading] = useState(false);

    const handleClick = async () => {
        setLoading(true);
        let result = false;
        try {
            result = await onClick(checkedInternal);
        } finally {
            setLoading(false);
            return result !== false;
        } 
    }

    const checkBox = (<>
        {loading ? (
            <div style={{padding:"0.5rem"}}>
                <Spinner 
                    style={{padding:"1.3rem"}}
                    size={15} 
                />
            </div>
        ) : (    
            <Checkbox
                checked={checkedInternal}
                disabled={loading} // protect against using stale state while updating
                onChange={async (e) => {
                    const result = await handleClick();
                    if(result) setChecked(!checkedInternal)
                }}
            />
        )}
    </>);

    return (
        <div style={{paddingLeft:"0.5rem"}}>
            <FormControlLabel
                style={{marginRight:0}}
                onClick={(e) => e.stopPropagation()}
                // sx={{ display: 'flex', width: '100%', mt: 2 }}
                control={checkBox}
                // Don't want the label to be clickable, just the box
                label={""}
            />
            <span style={{paddingLeft:0}}>
                {label}
            </span>
        </div>
    );
}