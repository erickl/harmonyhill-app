import { useState } from 'react';
import "./ActivitiesScreen.css";
import ActivitiesAllLists from './ActivitiesAllLists.js';
import SheetUploader from './SheetUploader.js';
import * as activityService from "../services/activityService.js";
import * as mealService from "../services/mealService.js";
import { useUserPermissions } from "../context/UserPermissionsContext.js";
import { useToast } from "../context/ToastContext.js";
import Switch from 'react-switch';
import CardHeader from './CardHeader.js';

/**
 * @param {*} param0 
 * @returns component for the activities of all customers
 */
export default function ActivitiesScreen({ context }) {
    const [includeTodos, setIncludeTodos] = useState(true);
    const { onError } = useToast();
    const { permissions } = useUserPermissions();

    const filterHeaders = {
        "after": "date",
        "before": "date",
    };

    const getDataForExport = async (filterValues, onProgress) => {
        const rows = await activityService.toArrays(filterValues, onProgress, onError);
        return rows;
    }

    const getMealDataForExport = async (filterValues, onProgress) => {
        const rows = await mealService.toArrays(filterValues, onProgress, onError);
        return rows;
    }

    const optionsMenu = (<>
        {permissions.isAdmin && (
            <div style={{ display: "flex", flexDirection:"column" }}>
                <SheetUploader 
                    label={"Activities"} 
                    onExportRequest={getDataForExport} 
                    filterHeaders={filterHeaders} 
                />
                <SheetUploader 
                    label={"Dishes"} 
                    onExportRequest={getMealDataForExport} 
                    filterHeaders={filterHeaders} 
                />
            </div>
        )}
    </>);

    const cardHeaderLeftBottom = (
        <label className='todo-switch'>
            <Switch
                width={35}
                height={15}
                handleDiameter={6}
                onChange={() => setIncludeTodos(prev => !prev)}
                checked={includeTodos}
            />
            <span>Show todos</span>
        </label>
    );

    return (
        <div className="fullscreen">
            <CardHeader
                context={context}
                title={"Activities"}
                layoutLeftBottom={cardHeaderLeftBottom}
                optionsMenu={optionsMenu}
            />

            <ActivitiesAllLists
                context={context}
                customer={null}
                includeTodos={includeTodos}
                includeSubTasks={context.enableSubTasks}
            />
        </div>
    );
};
