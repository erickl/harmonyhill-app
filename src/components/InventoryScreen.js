import React, { useState, useEffect } from 'react';
import * as inventoryService from "../services/inventoryService.js";
import { useUserPermissions } from "../context/UserPermissionsContext.js";
import * as utils from "../utils.js";
import { useToast } from "../context/ToastContext.js";
import { useProgressCounter } from "../context/ProgressContext.js";
import "./InventoryScreen.css";
import InventoryComponent from './InventoryComponent.js';
import CardHeader from './CardHeader.js';
import { Car } from 'lucide-react';

export default function InventoryScreen({ context }) {
    const [inventory, setInventory] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [itemInfo, setItemInfo] = useState({});
    const [loadingExpanded, setLoadingExpanded] = useState({});

    const { onError } = useToast();
    const { onProgress } = useProgressCounter();
    const { permissions } = useUserPermissions();

    useEffect(() => {
        const getInventory = async () => {
            const inventory_ = await inventoryService.get({}, onError);
            setInventory(inventory_);
            setIsLoading(false);
        };

        getInventory();
    }, []);

    if (isLoading) {
        return <p>Loading...</p>;
    }

    const cardHeaderRight = (<>
        {permissions.canEditInventory && (
            <button className="add-button" onClick={() => context.onNavigate('addInventory', { inventory: inventory })}>
                +
            </button>
        )}
    </>);

    return (
        <div className="fullscreen">
            <CardHeader
                context={context}
                title={"Inventory"}
                layoutRight={cardHeaderRight}
            />
            
            <div className="card-content">
                {inventory.map((item) => {
                    return (
                        <React.Fragment key={item.id}>
                            <InventoryComponent
                                item={item}
                                context={context}
                            />
                        </React.Fragment>
                    );
                })}
            </div>
        </div>
    );
}
