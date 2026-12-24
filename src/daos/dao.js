import { 
    where, query, limit,
    and,
    collection, collectionGroup,  
    doc,getDocs, getDoc, 
    runTransaction,
    setDoc, updateDoc, deleteDoc,
    onSnapshot
} from 'firebase/firestore';
import { db, auth } from "../firebase.js";
import * as constant from "./daoConst.js";
import * as utils from "../utils.js";
import * as userService from "../services/userService.js";
import { DateTime } from 'luxon';

export { constant }

export function subscribe(path, setDocs, filters = [], onError = null) {
    let unsubscribe = null;
    let cancelled = false;

    (async() => {
        if(cancelled) return;
        const isAdmin = await userService.isAdmin();

        try {
            path = utils.isString(path) ? path.split("/") : path;    
            const collectionRef = collection(db, ...path);

            const constraints = [];

            if(filters?.length > 0) {
                // If 'or' is involved, firebase wants the top query as an 'and'
                filters =  [and(...filters)];
                constraints.push(...filters);  
            }

            const docQuery = query(collectionRef, ...constraints);

            unsubscribe = onSnapshot(docQuery, (snapshot) => {
                let docs = snapshot.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() }));
                docs.forEach((doc) => utils.allToDateTime(doc));
                
                // Todo: put bar in place until all recent docs has a deleted flag. Firestore filtering 
                // on deletedAt == null doesn't work for docs that don't have deletedAt field at all
                if(!isAdmin) {
                    docs = docs.filter((doc) => utils.isEmpty(doc.deletedAt));
                }

                setDocs(docs);
            });
        } catch(e) {
            if(onError) onError(`Unexpected error in subscription: ${e.message}`);
        }
    })();

    return () => {
        cancelled = true;
        if(unsubscribe) unsubscribe();
    }
}

export function subscribeAll(collectionName, setDocs, filters = [], onError = null) {
    let unsubscribe = null;
    let cancelled = false;

    (async () => {
        try {
            if(cancelled) return;
            const isAdmin = await userService.isAdmin();

            const collectionRef = collectionGroup(db, collectionName);

            const constraints = [];

            if(filters?.length > 0) {
                // If 'or' is involved, firebase wants the top query as an 'and'
                filters =  [and(...filters)];
                constraints.push(...filters); 
            } 

            const docQuery = query(collectionRef, ...constraints);

            unsubscribe = onSnapshot(docQuery, (snapshot) => {
                let docs = snapshot.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() }));
                docs.forEach((doc) => utils.allToDateTime(doc));
                
                // Todo: put bar in place until all recent docs has a deleted flag. Firestore filtering 
                // on deletedAt == null doesn't work for docs that don't have deletedAt field at all
                
                if(!isAdmin) {
                    docs = docs.filter((doc) => utils.isEmpty(doc.deletedAt));
                }

                setDocs(docs);
            });
        } catch(e) {
            if(onError) onError(`Unexpected error, unSubAll: ${e.message}`);
        }
    })();

    return () => {
        cancelled = true;
        if(unsubscribe) unsubscribe();
    }
}

export async function getOne(path, id, onError = null) {
    if(!id || !path) return null;

    try {
        path = utils.isString(path) ? path.split("/") : path;
        const docRef = doc(db, ...path, id);
        const snapshot = await getDoc(docRef);
        if(snapshot.exists()) {
            const doc = { ...snapshot.data(), id: snapshot.id, ref: snapshot.ref };
            utils.allToDateTime(doc);

            if(doc.deletedAt) {
                // If doc is soft deleted, only admins can see it
                const isAdmin = await userService.isAdmin();
                return isAdmin ? doc : null;
            }
            
            return doc
        }
        return null;
    } catch (e) {
        if(onError) onError(`Error getting one document ${path}/${id}: ${e.message}`);
        return null;
    }
}

export async function get(path, filters = [], ordering = [], max = -1, onError = null) {
    if(!path) return [];

    try {
        path = utils.isString(path) ? path.split("/") : path;
        
        const collectionRef = collection(db, ...path);
        
        const constraints = [];

        // todo: uncomment once all records have soft delete fields
        // if(!isAdmin) {
        //     filters.push(where("deletedAt", "!=", null));
        // }
        
        if(filters?.length > 0)  {
            // If 'or' is involved, firebase wants the top query as an 'and'
            filters =  [and(...filters)];
            constraints.push(...filters);   
        }
        
        if(ordering?.length > 0) constraints.push(...ordering);
        if(max !== -1)           constraints.push(limit(max))
        
        const docQuery = query(collectionRef, ...constraints);
        const snapshot = await getDocs(docQuery);
        if (snapshot.empty) {
            return [];
        }
        let docs = snapshot.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() }));
        docs.forEach((doc) => utils.allToDateTime(doc));
        
        // Todo: put bar in place until all recent docs has a deleted flag. Firestore filtering 
        // on deletedAt == null doesn't work for docs that don't have deletedAt field at all
        const isAdmin = await userService.isAdmin();
        if(!isAdmin) docs = docs.filter((doc) => utils.isEmpty(doc.deletedAt));
       
        return docs
    } catch (e) {
        if(onError) onError(`Error getting documents from ${path}: ${e.message}`);
        return []; 
    }
}

// if startingAt is empty in db, the orderBy() call leaves the objects in db (i.e) not fetching them. So do the sorting ourselves
// let ordering = [ orderBy("startingAt", "asc") ];
export function sort(unsorted, fieldName, order = "asc") {
    order = order.toLowerCase();
    try {
        const sorted = unsorted.sort((a, b) => {
            const aVal = a[fieldName];
            const bVal = b[fieldName];
            
            const aIsNull = utils.isEmpty(aVal)
            const bIsNull = utils.isEmpty(bVal)
            
            if (aIsNull && bIsNull) return 0;
            if (aIsNull) return 1; // a goes after b
            if (bIsNull) return -1; // b goes after a
            
            return order == "asc" ? aVal - bVal : bVal - aVal;
        });
        return sorted;
    } catch(e) {
        return false; // todo: message the user somehow
    }
}

// todo: id needs to be the entire doc path, which makes this function potentially superfluous
export async function getOneFromSubCollection(collectionName, id, onError = null) {
    try {
        const q = query(
            collectionGroup(db, collectionName),
            where("__name__", "==", id),
            limit(1)
        );

        const snapshot = await getDocs(q);
        if (snapshot.empty) {
            return null;
        }
        
        let docs = snapshot.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() }));
        docs.forEach((doc) => utils.allToDateTime(doc));

        // If docs are soft deleted, only admins can see them
        const isAdmin = await userService.isAdmin();
        if(!isAdmin) docs = docs.filter((doc) => utils.isEmpty(doc.deletedAt));

        return docs.length > 0 ? docs[0] : null;
    } catch(e) {
        if(onError) onError(`Error getting ${id} from ${collectionName}: ${e.message}`);
        return null;
    }
}

export async function getSubCollections(collectionName, filters = [], ordering = [], onError = null) {
    try {
        if(filters?.length > 0)  {
            // If 'or' is involved, firebase wants the top query as an 'and'
            filters = [and(...filters)];
        }

        const collectionGroupRef = collectionGroup(db, collectionName);
        const docQuery = query(collectionGroupRef, ...filters, ...ordering);

        const snapshot = await getDocs(docQuery);
        if (snapshot.empty) {
            //console.log(`No documents found in ${collectionName}`);
            return [];
        }
        let docs = snapshot.docs.map(doc => ({ id: doc.id, ref: doc.ref, ...doc.data() }));
        docs.forEach((doc) => utils.allToDateTime(doc));
        
        // If docs are soft deleted, only admins can see them
        const isAdmin = await userService.isAdmin();
        if(!isAdmin) docs = docs.filter((doc) => utils.isEmpty(doc.deletedAt));

        return docs;
    } catch (e) {
        if(onError) onError(`Error getting documents from collection ${collectionName}: `, e);
        return [];
    }
}

/**
 * Creates and includes a change logs string in the new booking object.
 * Cannot update createdAt or createdBy
 */
export async function update(path, id, update, updateLogs, onError = null, writes = []) { 
    try {
        path = utils.isString(path) ? path.split("/") : path;

        const update_ = utils.deepCopy(update);
        utils.allToTimestamp(update_);

        const originalData = await getOne(path, id);

        if(!originalData) {
            return onError(`Document ${path}/${id} doesn't exist (yet). Can't be updated`);
        }

        const currentUsername = await userService.getCurrentUserName();
        const now = new Date();

        // Remove any field which should not be updated
        if(utils.exists(update_, "createdAt")) {
            delete update_.createdAt;
        }
        if(utils.exists(update_, "createdBy")) {
            delete update_.createdBy;
        }

        if(utils.exists(update_, "id")) {
            delete update_.id;
        }
        if(utils.exists(update_, "ref")) {
            delete update_.ref;
        }

        // Add change to the update logs
        let diff = [];
        if(updateLogs) {
            diff = jsonObjectDiffStr(originalData, update_);
        
            if(diff.length === 0) {
                utils.allToDateTime(originalData);
                return originalData;
            }

            // Log user activity
            const updateLog = {
                "document"  : `${path.join("/")}/${id}`,
                "edit"      : diff,
                "createdBy" : currentUsername,
                "createdAt" : now,
                "action"    : "update" 
            };
            const updateLogRef = doc(db, ...["userLogs"], `u-${id}-${Date.now()}`);
            writes.push((tx) => tx.set(updateLogRef, updateLog));

            // Append to change log subcollection of updated document
            const log2 = {diff:diff};
            const addUpdateLogResult = await add([...path, id, "updates"], `update-${Date.now()}`, log2, onError, writes);
        }

        update_.updatedAt = now;
        update_.updatedBy = currentUsername;

        // Run the main update
        const ref = doc(db, ...path, id);
        writes.push((tx) => tx.update(ref, update_));
        
        const updatedDoc = {...originalData, ...update_};
        utils.allToDateTime(updatedDoc);
        return updatedDoc;
    } catch (e) {
        if(onError) onError(`Error updating document ${path}/${id}: ${e.message}`);
        return false;
    }
}

export async function add(path, id, data, onError = null, writes = []) {
    if(!path || !id || !data) return false;

    try {
        path = utils.isString(path) ? path.split("/") : path;

        const data_ = utils.deepCopy(data);
        utils.allToTimestamp(data_);

        data_.createdAt = new Date();
        data_.createdBy = await userService.getCurrentUserName();

        if(utils.exists(data_, "id")) {
            delete data_.id;
        }

        // Log user activity
        const addLog = {
            "document"  : `${path.join("/")}/${id}`,
            "createdBy" : data_.createdBy,
            "createdAt" : data_.createdAt,
            "action"    : "create" 
        };
        const addLogRef = doc(db, ...["userLogs"], `c-${id}`);
        writes.push((tx) => tx.set(addLogRef, addLog));    
        
        // Create the data record in DB
        const ref = doc(db, ...path, id);
        writes.push((tx) => tx.set(ref, data_));
        
        const dataToReturn = utils.deepCopy(data_);
        utils.allToDateTime(dataToReturn);
        dataToReturn.id = id;
        dataToReturn.ref = ref;
        return dataToReturn;
    } catch (e) {
        if(onError) onError(`Error adding document ${path}/${id}: ${e.message}`);
        return false;
    }
}

export async function softRemove(path, id, onError = null, writes = []) {
    if(!path || !id) return false;

    try {
        const docIdToDelete = `${path.join("/")}/${id}`;

        // Log the deleted data before deleting it
        let dataToDelete = await getOne(path, id);
        if (!dataToDelete) {
            if(onError) onError(`Document ${docIdToDelete} could not be deleted because it was not found`);
            return false;
        }

        const updateData = {
            deletedBy : await userService.getCurrentUserName(),
            deletedAt : new Date()
        };
        
        // Soft delete document
        const updateResult = await update(path, id, updateData, true, onError, writes);
        if(updateResult === false) return false;
        
        return updateResult;
    } catch (e) {
        if(onError) onError(`Error (s_ft) deleting document ${path}/${id}: ${e.message}`);
        return false;
    }
}

export async function remove(path, id, onError = null, writes = []) {
    if(!path || !id) return false;

    try {
        const docIdToDelete = `${path.join("/")}/${id}`;

        // Log the deleted data before deleting it
        let dataToDelete = await getOne(path, id);
        if (!dataToDelete) {
            if(onError) onError(`Document ${docIdToDelete} could not be deleted because it was not found`);
            return false;
        }

        dataToDelete.deletedBy = await userService.getCurrentUserName();
        dataToDelete.deletedAt = new Date();
        dataToDelete.deletedFrom = docIdToDelete;

        // Log user activity
        const delLog = {
            "document"  : dataToDelete.deletedFrom,
            "createdBy" : dataToDelete.deletedBy,
            "createdAt" : dataToDelete.deletedAt,
            "action"    : "delete" 
        };
        const delLogRef = doc(db, ...["userLogs"], `d-${id}`);
        writes.push((tx) => tx.set(delLogRef, delLog));
        
        // Store deleted document in separate collection as safety measure
        const addDeleteLogRecord = await add(["deleted"], `d-${id}`, dataToDelete, onError, writes);
        if(addDeleteLogRecord === false) return false;
        
        // Delete document
        const ref = doc(db, ...path, id);
        writes.push((tx) => tx.delete(ref));
        return true;
    } catch (e) {
        if(onError) onError(`Error deleting document ${path}/${id}: ${e.message}`);
        return false;
    }
}

/**
 * @param {*} existing database record 
 * @returns path to record (excl ID) in an array
 */
export function getPath(record) {
    try {
        if(!record) return [];
        const path = record.ref.path;
        let pathArray = path.split("/");
        // remove record ID, preserve only path to record
        pathArray.pop(); 
        return pathArray;
    } catch(e) {
        return [];
    }
}

// Todo: this doesn't work for subTasks obviously... since the start of the path might be bookings
export function getType(record) {
    if(!record) return null;

    try {
        const path = record.ref.path;
        let pathArray = path.split("/");
        
        return pathArray.length > 0 ? pathArray[0] : null;
    } catch(e) {
        return null;
    }
}

export async function getParent(child) {
    const childDocRef = child.ref;
    if(!childDocRef) return null;

    const childCollectionRef = childDocRef.parent;
    if(!childCollectionRef) return null;

    const parentDocRef = childCollectionRef.parent;
    if(!parentDocRef) return null;

    const parentSnap = await getDoc(parentDocRef);
    if (parentSnap.exists()) {
        let parentData = parentSnap.data();
        parentData.id = parentSnap.id;
        parentData.ref = parentSnap.ref;
        utils.allToDateTime(parentData);
        return parentData;
    }
    
    return null;
}

export function decideCommit(writes) {
    if(!writes || !Array.isArray(writes)) {
        return false;
    }

    const commit = writes.length === 0;
    if(commit) {
        // Just so 'writes' won't be empty again, and commit at other places than the 1st 'level'
        writes.push(null);
    }
    
    return commit;
}

export async function commitTx(writes = [], onError = null) {
    const result = await runTransaction(db, async (transaction) => {
        for(const write of writes) {
            if(!write) continue;
            try {
                write(transaction);
            } catch(e) {
                if(onError) onError(`Error: ${e.message}`);
                return false;//Promise.reject(`Error: ${e.message}`);
            }
        }
        return true;
    });

    return result;
}

export function jsonObjectDiffStr(obj1, obj2, level = 0) {
    let diff = [];
    
    try {
        if(level > 20) {
            throw new Error("Object is too nested. Can't resolve the difference");
        }

        if(utils.isEmpty(obj1)) {
            throw new Error("Original object was null");
        }
        if(utils.isEmpty(obj2)) {
            throw new Error("New object was null");
        }

        for (const key in obj2) {
            try {
                if(key === "updatedBy") continue;
                if(key === "updatedAt") continue;
                if(key === "createdBy") continue;
                if(key === "createdAt") continue;

                const val1 = obj1[key];
                const val2 = obj2[key];

                if(utils.isEmpty(val1) && utils.isEmpty(val2)) {
                    continue;
                }
                else if (utils.isEmpty(val1)) {
                    // Display human readable data
                    const val2Legible = utils.isDate(val2) ? utils.to_ddMMM_HHmm(val2) : val2; 
                    diff.push(`Added ${key}: ${val2Legible}`);
                } 
                else if(utils.isDate(val2)) {
                    const val1DateTime = utils.toDateTime(val1);
                    const val2DateTime = utils.toDateTime(val2);
                    if(!val1DateTime.equals(val2DateTime)) {
                        diff.push(`Updated ${key}: ${utils.to_ddMMM_HHmm(val1DateTime)} -> ${utils.to_ddMMM_HHmm(val2DateTime)}`);
                    }
                }
                else if(utils.isJsonObject(val2)) {
                    const internalDiff = jsonObjectDiffStr(val1, val2, level+1);
                    if(!utils.isEmpty(internalDiff)) {
                        // TODO: Implement better solution later: maybe with dot notaion (key.key2: val1 -> val2)
                        diff.push(`${key}: ${JSON.stringify(internalDiff)}`);
                    }
                }
                else if (val2 !== val1) {
                    const val1Legible = utils.isDate(val1) ? utils.to_ddMMM_HHmm(val1) : val1; 
                    const val2_ = utils.isEmpty(val2) ? "[empty]" : val2;
                    diff.push(`Updated ${key}: ${val1Legible} -> ${val2_}`);
                }
            } catch(e) {
                diff.push(`Failed comparing field ${key}: ${e.message}`);
            }
        }

        if(level > 0) {
            return diff;
        }

        // add prefix with user info & remove the last comma and space
        // if (diff.length > 0) {
        //     const username = await userService.getCurrentUserName();
        //     const nowStr = utils.to_yyMMddHHmmTz(DateTime.now());
        //     diff = `Updated by ${username} at ${nowStr}: ${diff}`;
        //     diff = diff.slice(0, -2);
        // }
    } catch(e) {
        diff.push(`Unexpected error in update comparison: ${e.message}`);
    }

    return diff;
}
