import React, { useState, useEffect } from 'react';
import { useMenu } from '../context/MenuContext.js';
import { useUserPermissions } from "../context/UserPermissionsContext.js";
import { useToast } from "../context/ToastContext.js";
import * as userService from "../services/userService.js";
import { useMarkDownModal } from "../context/MarkDownContext.js";
import packageJson from '../../package.json';
import { XIcon } from 'lucide-react';
import "./SideMenu.css";

export default function SideMenu({ context }) {

    const { open, close } = useMenu("sideMenu");
    const { onError } = useToast();
    const { permissions, user } = useUserPermissions();
    const { onDisplayMarkdown } = useMarkDownModal();

    const logout = async () => {
        const success = await userService.logout();
        if (success) {
            close();
        } else {
            onError("Couldn't logout");
        }
    }

    const textColor = "black";

    return (<>
        {open && (
            <div
                onClick={() => close()}
                style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(0,0,0,0.0)',
                    zIndex: 2999, // just below the menu
                }}
            />
        )}
        <div
            style={{
                display: "flex",
                flexDirection: "column",
                height: "100vh",
                width: "clamp(280px, 20vw, 400px)",
                position: 'fixed',
                top: 0,
                left: 0,
                transform: open ? 'translateX(0)' : 'translateX(-100%)',
                backgroundColor: 'white',
                color: 'white',
                transition: 'transform 0.3s ease-in-out',
                zIndex: 3000,
                padding: '1rem',
            }}
        >
            <XIcon onClick={close} style={{ color: textColor, marginBottom: '1rem' }} />

            <ul className='menu-list'>
                {permissions.isAdmin && (
                    <li><p onClick={() => {
                        context.onNavigate('admin');
                        close();
                    }}
                        style={{ color: textColor }}>Admin</p>
                    </li>
                )}

                {permissions.isAdmin && (
                    <li><p onClick={() => {
                        context.onNavigate('menu');
                        close();
                    }}
                        style={{ color: textColor }}>Food Menu</p>
                    </li>
                )}

                {permissions.canReadInventory && (
                    <li><p onClick={() => {
                        context.onNavigate('inventory');
                        close();
                    }}
                        style={{ color: textColor }}>Inventory</p>
                    </li>
                )}

                <li><p onClick={() => {
                    context.onNavigate('todo-list');
                    close();
                }}
                    style={{ color: textColor }}>Todo</p>
                </li>

                {permissions.isAdmin && (
                    <li><p onClick={() => {
                        context.onNavigate('userLogs');
                        close();
                    }}
                        style={{ color: textColor }}>User Logs</p>
                    </li>
                )}
            </ul>

            <div className="side-menu-footer">
                <p onClick={() => logout()} style={{ color: textColor }}>Logout</p>

                {user && (
                    <p
                        onClick={(e) => {
                            e.stopPropagation();
                            onDisplayMarkdown("Permissions", permissions);
                        }}
                    >
                        User: {user.name}, {user.role}
                    </p>
                )}
                <p>
                    v{packageJson.version}
                </p>
            </div>
        </div>
    </>);
}
