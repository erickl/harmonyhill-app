import { Timer } from "lucide-react";
import * as utils from "../utils.js";

export default function DurationIcon({duration}) {
    return (
        <div style={{position: "relative", display:"flex", flexDirection:"column", alignItems:"center"}}>
            <Timer size={22} />
            <span style={{
                position: "absolute", top:"0.85rem", left:"0.15rem", fontSize:"0.88rem", fontWeight:"bold",
                // Outline in the .box background color, so the text stands out from the icon
                WebkitTextStroke:"6px #eeeded", paintOrder:"stroke fill"
            }}>
                {duration !== 0 && !utils.isEmpty(duration) ? `${duration}'` : "?"}
            </span>
        </div>
    );
}