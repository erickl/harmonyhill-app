import React, { useEffect, useState } from 'react';
import * as menuService from "../services/menuService.js";
import { useConfirmationModal } from '../context/ConfirmationContext.js';
import { useToast } from '../context/ToastContext.js';
import MealComponent from './MealComponent.js';
import { useSuccessNotification } from '../context/SuccessContext.js';
import CardHeader from './CardHeader.js';

export default function MenuScreen({ context }) {
    const [items, setItems] = useState([]);

    const { onConfirm } = useConfirmationModal();
    const { onSuccess } = useSuccessNotification();
    const { onError } = useToast();

    useEffect(() => {
        const loadMenu = async () => {
            const items = await menuService.get();
            setItems(items);
        };

        loadMenu();
    }, []);

    const handleDeleteItem = async (item) => {
        onConfirm(`Are you sure you want to delete ${item.name}?`, async () => {
            const deleteResult = await menuService.remove(item, onError);

            if (deleteResult !== false) {
                const newItems = items.filter((item2) => item2.id !== item.id);
                setItems(newItems);
                onSuccess();
            }
        });
    }

    return (
        <div className="fullscreen">
            <CardHeader
                context={context}
                title={"Food Menu"}
            />
            
            <div className="card-content">
                {items.map((item) => {
                    return (
                        <MealComponent
                            context={context}
                            item={item}
                            handleDelete={handleDeleteItem}
                        />
                    );
                })}
            </div>
        </div>
    );
}
