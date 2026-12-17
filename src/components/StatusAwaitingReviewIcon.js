import { gapi } from "gapi-script";
import { UserCheck } from "lucide-react";
    
export default function StatusAwaitingReviewIcon({ reviewer, size = 20, color = "gray" }) {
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
        left: -3,
        top: 17, 
        color: "black",
        fontSize:"0.7rem",
    }

    return (
        <div style={style}>
            <UserCheck size={size} color={color} margins={0} />
            <span style={symbolStyle}>{reviewer}</span>
        </div>
    )
};