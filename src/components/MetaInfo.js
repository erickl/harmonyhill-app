import "./MetaInfo.css";
import * as utils from "../utils.js";
import { useToast } from "../context/ToastContext.js";
import { useGenericModal } from '../context/GenericContext.js';
import { buildLogsDom } from "../services/logsService.js";
import { useUserPermissions } from "../context/UserPermissionsContext.js";

export default function MetaInfo({ document }) {

    const { onError } = useToast();
    const { onDisplayPopup } = useGenericModal();
    const { permissions } = useUserPermissions();

    const handleMetaInfoClick = () => {
        if(!permissions.isAdmin) return;
        
        const builtLogs = buildLogsDom(document, onError);
        const header = `Change Logs`;
        onDisplayPopup(header, builtLogs);
    }

    let metaInfo = "";

    if (document) {
        const createdAt = utils.to_ddMMM_HHmm(document.createdAt);
        const updatedAt = utils.exists(document, "updatedAt") ? utils.to_ddMMM_HHmm(document.updatedAt) : "";
        const createdMetaInfo = `Created by ${document.createdBy}, ${createdAt}`;
        const updatedMetaInfo = document.updatedBy ? ` | Updated by ${document.updatedBy}, ${updatedAt}` : "";
        metaInfo = `${createdMetaInfo}${updatedMetaInfo}`;
    }

    return (
        <div className="meta-info-container">
            <span className="meta-text" onClick={(e) => {
                e.stopPropagation();
                handleMetaInfoClick();
            }}>
                {metaInfo}
            </span>
        </div>
    );
}
