import { useState } from 'react';
import "./CardHeader.css";
import {EllipsisVertical} from "lucide-react"
import VeganHamburgerButton from "./VeganHamburgerButton.js";
import { useUserPermissions } from "../context/UserPermissionsContext.js";
import NotificationButton from './NotificationButton.js';
import { createPortal } from 'react-dom';

export default function CardHeader({context, title, layoutLeftBottom, layoutRight, optionsMenu}) {
    const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);

    const { permissions } = useUserPermissions();

    return (
        <div className="card-header">
            <div className='card-header-left'>
                <VeganHamburgerButton />

                {context.canGoBack && (
                    <div className='back-button'
                        onClick={() => context.onClose()}
                    >
                        {"<"}
                    </div>
                )}
                
                <div className='card-header-title'>
                    <h2 className="card-title">
                        {title}
                    </h2>
                    {layoutLeftBottom && (
                        <div className='card-header-left-bottom'>
                            {layoutLeftBottom}
                        </div>
                    )}
                </div>
            </div>

            <div className="card-header-right">
                
                {layoutRight && (<>
                    {layoutRight}
                </>)}

                {permissions.isAdmin && (
                    <NotificationButton />
                )}

                {optionsMenu && (
                    <EllipsisVertical 
                        onClick={(e) => {
                            e.stopPropagation();
                            setOptionsMenuOpen(prev => !prev);
                        }}
                    />
                )}
            </div>
            

            {optionsMenuOpen && createPortal(
                <div className="card-header-options-menu">
                    {optionsMenu}
                </div>,
                document.body
            )}
        </div>
    );
}