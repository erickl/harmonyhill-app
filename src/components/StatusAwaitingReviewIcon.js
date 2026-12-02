import { gapi } from "gapi-script";
import { UserCheck } from "lucide-react";
    
export default function StatusAwaitingReviewIcon({ reviewer, size = 24, color = "gray" }) {
    const style = { 
        position      : "relative", 
        width         : size, 
        height        : size, 
        margin        : "0",
        top: -5,
        display       : "flex", 
        flexDirection : "column", 
        alignItems    : "center",
    };

    const symbolStyle = { 
        position: "absolute", 
        //left: 7.5,
       top: 5, 
        color: "black",
    }

    return (
        <div style={style}>
            <UserCheck size={size} color={color} margins={0} />
            <p style={symbolStyle}>{reviewer}</p>
        </div>
    )
};