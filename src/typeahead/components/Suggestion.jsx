import { useEffect, useRef } from "react";

const Suggestion = ({ text, query, clickHandler, highLight }) => {

    const elemRef = useRef()

    useEffect(() => {
        if (highLight) {
            elemRef?.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })
        }

    }, [highLight])
    if (!query) {
        return (
            <div
                className={`px-4 py-2.5 cursor-pointer transition-colors duration-150 text-slate-200 ${highLight ? "bg-blue-600/30 text-blue-300 font-medium border-l-4 border-blue-500 pl-3" : "hover:bg-slate-700/50"
                    }`}
                onClick={clickHandler}
            >
                {text}
            </div>
        );
    }

    // Escape special regex characters in query to prevent invalid regex crashes
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const wordArr = text.split(new RegExp(`(${escapedQuery})`, "gi"));

    return (
        <div
            ref={elemRef}
            className={`px-4 py-2.5 cursor-pointer transition-colors duration-150 flex items-center justify-between text-slate-200 ${highLight ? "bg-blue-600/30 text-blue-300 font-medium border-l-4 border-blue-500 pl-3" : "hover:bg-slate-700/50"
                }`}
            onClick={clickHandler}
        >
            <span>
                {wordArr.map((word, ind) =>
                    word.toLowerCase() === query.toLowerCase() ? (
                        <span key={ind} className="text-amber-400 font-bold bg-amber-400/10 px-0.5 rounded">
                            {word}
                        </span>
                    ) : (
                        <span key={ind}>{word}</span>
                    )
                )}
            </span>
        </div>
    );
};

export default Suggestion