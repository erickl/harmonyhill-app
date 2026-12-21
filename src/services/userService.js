import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile, deleteUser } from "firebase/auth";
import { auth } from "../firebase.js";
import * as userDao from "../daos/userDao.js";
import * as utils from "../utils.js";
import {commitTx, decideCommit} from "../daos/dao.js";

let users = null;
let currentUser = null;
let permissions = null;

export function resetCache() {
    currentUser = null;
    permissions = null;
    users = null;
}

export async function signUp(username, initials, email, role, password, onError, writes = []) {
    const commit = decideCommit(writes);

    try {
        const existingUsers = await userDao.get({email: email});
        if (existingUsers && existingUsers.length > 0) {
            console.error(`User ${email} already exists`);
            return false;
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        await updateProfile(user, {
            displayName: username,
        });

        const userData = {
            name: username,
            shortName: initials,
            email: email,
            role: role,
            lastLoginAt: null,
            approved: false,
        };

        const addUserDataSuccess = await userDao.add(user.uid, userData, onError, writes);
        if(addUserDataSuccess === false) return false;

        const permissionsSuccess = await createPermissions(addUserDataSuccess, onError, writes);
        if(permissionsSuccess === false) return false;

        if(commit) {
            if((await commitTx(writes, onError)) === false) {
                throw new Error(`Unexpected error`);
            }
        }
    } catch (e) {
        onError(`Error signing up: ${e.message}`);
    } finally {
        // If we don't log them out here, they will be logged in right after registering. We need to approve them first
        await signOut(auth);
    }

    return true;
}
  
/**
 * @param {*} username can be the username or email
 * @param {*} password 
 * @param {*} onError is a callback, called with an error message if something goes wrong
 * @returns true if log in successful, otherwise false
 */
export async function login(username, password, onError, writes = []) {
    const commit = decideCommit(writes);

    if(!utils.isString(username) || !utils.isString(password)) {
        onError(`Username or password ${username} is incorrect (1)`);
        return false;
    }
    username = username.trim();

    try {
        const isApproved = await isUserApproved(username);
        if(!isApproved) {
            onError(`Username or password is incorrect (2)`);
            return false;
        }
        
        // In case username is not the email, find the email to use email auth with firebases
        const userData = await getUser(username);
        if(!userData) {
            onError(`Username or password is incorrect (3)`);
            return false;
        }

        currentUser = userData;
        const email = userData.email;
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const firebaseUser = userCredential.user;
    
        const success = await userDao.updateLastLoggedIn(firebaseUser.uid, onError, writes);
        if(success === false) return false;
     
        if(commit) {
            if((await commitTx(writes, onError)) === false) return false;
        }
     
        return success;
    } catch (error) {
        onError(`Username or password is incorrect (4)`);
        return false;
    }
}

export function isLoggedIn() {
    // user == null if not logged in
    const user = getFirebaseUser();
    if (!user) {
        return false;
    }

    return true;
}

export async function logLastActive(onError, writes = []) {
    const commit = decideCommit(writes);

    try {
        const fbUser = getFirebaseUser();
        if (!fbUser) {
            return null;
        }

        const result = await userDao.update(fbUser.uid, {"lastActiveAt": utils.toFireStoreTime(utils.now())}, onError, writes);
        if(result === false) return false;

        if(commit) {
            if((await commitTx(writes, onError)) === false) return false;
        }

        return result;
    } catch(e) {
        return false;
    }  
}

function getFirebaseUser() {
    const user = auth.currentUser;
    return user ? user : null;
}

export async function getCurrentUser() {
    if(utils.isEmpty(currentUser)) {
        const user = getFirebaseUser();
        if (!user) return null;

        currentUser = await userDao.getOne(user.uid);

    }
    return currentUser;
}

export async function getUserRole() {
    const user = await getCurrentUser();
    if(!user) return null;
    return user.role;
}

export async function getPermissions(user, onError) {
    if(user) {
        return await userDao.getPermissions(user, onError);
    }
    else if(utils.isEmpty(permissions)) {
        if(!user) user = await getCurrentUser();
        if(!user) return {};
        permissions = await userDao.getPermissions(user, onError);
    }
    return permissions;
}

export async function isManagerOrAdmin() {
    const permissions_ = await getPermissions();
    if(!permissions_) return false;
    return permissions_.isAdmin === true || permissions_.isManager === true;
}

export async function canSeeAllBookings() {
    const user = await getCurrentUser();
    if(!user) return false;
    return user.role === "admin" || user.role === "manager";
}

export async function hasEditBookingsPermissions() {
    return isManagerOrAdmin();
}

export async function hasAddBookingsPermissions() {
    return isManagerOrAdmin();
}

export async function logout() {
    try {
        resetCache();
        await signOut(auth);
        return true;
    } catch(error) {
        console.log("Error logging out: ", error.message);
        return false;
    }
}

export async function getCurrentUserName() {
    const user = await getCurrentUser();
    return user && user.name ? user.name : "unknown";
}

export async function isAdmin() {
    const permissions_ = await getPermissions();
    if(!permissions_) return false;
    return permissions_.isAdmin === true;
}

export async function approve(email, writes = []) {
    const commit = decideCommit(writes);
    
    if(!isAdmin()) return false;

    const user_ = await userDao.get({email: email});
    if (!user_ || user_.length === 0) {
        console.error(`User ${email} not found`);
        return false;
    }
    const user = user_[0];
    const result = await userDao.update(user.id, {approved: true}, writes);
    if(result === false) return false;
    
    if(commit) {
        if((await commitTx(writes)) === false) return false;
    }

    return result;
}

async function getUser(username) {
    if(!utils.isString(username)) return null;
    username = username.trim();

    let user_ = await userDao.get({username: username});
    if (!user_ || user_.length === 0) {
        user_ = await userDao.get({email: username.toLowerCase()}); // emails don't care about case
        if (!user_ || user_.length === 0) {
            return null;
        }
    }
    const user = user_[0];
    return user;
}

export async function getUsers() {
    if(utils.isEmpty(users)) {
        users = await userDao.get();
    }
   
    return users;
}

/**
 * Check if the user is approved, by email or username
 * @param {*} username can be the username or email
 * @returns true if user approved, otherwise false
 */
export async function isUserApproved(username) {
    const user = await getUser(username);
    return user && user.approved;
}

async function createPermissions(user, onError, writes = []) {
    const defaultValue = false;

    const newPermissions = {
        "isAdmin" : defaultValue,
        "isManager": defaultValue,

        "bookings-r": true,
        "bookings-u": defaultValue,
        "bookings-c": defaultValue,
        "bookings-d": defaultValue,

        "activities-r": true,
        "activities-u": defaultValue,
        "activities-c": defaultValue,
        "activities-d": defaultValue,

        "expenses-r": defaultValue,
        "expenses-u": defaultValue,
        "expenses-c": defaultValue,
        "expenses-d": defaultValue,

        "incomes-r": defaultValue,
        "incomes-u": defaultValue,
        "incomes-c": defaultValue,
        "incomes-d": defaultValue,

        "inventory-r": true,
        "inventory-u": defaultValue,

        "incomes-transfers-r": defaultValue,  
    };

    return await userDao.addPermissions(user, newPermissions, onError, writes);
}