import { gapi } from "gapi-script";
import { UserCheck } from "lucide-react";
import { useUserPermissions } from "../context/UserPermissionsContext.js";
    
export default function StatusAwaitingReviewIcon({ reviewer, size = 20, color = "gray" }) {
    const {users} = useUserPermissions();

    const reviewerUser = users ? users.find(user => user.name === reviewer) : null;
    const shortName = reviewerUser ? reviewerUser.shortName : "?";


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
        left:0,
        top: 17, 
        color: "black",
        fontSize:"0.7rem",
    }

    return (
        <div style={style}>
            <UserCheck size={size} color={color} margins={0} />
            <span style={symbolStyle}>{shortName}</span>
        </div>
    )
};