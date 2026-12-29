export default function RecordFooter({record, onEdit, onDelete}) {
    const { user } = useUserPermissions();
    const { onError } = useToast();
    const { onDisplayPopup, hidePopup } = useGenericModal();

    const handleDelete = async() => {
        await utils.wait(2000);
        return await recordService.remove(record, onError);
    }

    return (

    );
}