export default function GenericStatusIcon({specific, symbol = "!" }) {
    const symbolStyle = { 
        display: "flex",
        flexDirection: "column",
        alignItems: "center", 
    };

    const common = {
        width           : "1.1rem",
        height          : "1.1rem",
        borderRadius    : "50%",
        display         : "flex",
        alignItems      : "center",
        justifyContent  : "center",
        fontSize        : "0.8rem",
        fontWeight      : "bold",
    };   

    const style = { ...common, ...specific };

    return (
        <div style={symbolStyle}>
            <div style={style}>{symbol}</div>
        </div>
    );
};
