import { Folder } from "./components/Folder";
import { File } from "./components/File"
import "./index.css"
// Decide what would be the structure of the object containing folder object
// Additional Feature you can generate a new config also by adding new folder and files on the current config



const CONFIG = {
    id: "root",
    name: "My Files",
    type: "folder",
    children: [
        {
            id: "folder-1",
            name: "Documents",
            type: "folder",
            children: [
                {
                    id: "folder-1-1",
                    name: "Work",
                    type: "folder",
                    children: [
                        {
                            id: "file-1",
                            name: "Resume.pdf",
                            type: "file",
                            extension: "pdf",
                        },
                        {
                            id: "file-2",
                            name: "Project Proposal.docx",
                            type: "file",
                            extension: "docx",
                        },
                    ],
                },
                {
                    id: "file-3",
                    name: "Notes.txt",
                    type: "file",
                    extension: "txt",
                },
            ],
        },
        {
            id: "folder-2",
            name: "Pictures",
            type: "folder",
            children: [
                {
                    id: "file-4",
                    name: "Vacation.jpg",
                    type: "file",
                    extension: "jpg",
                },
                {
                    id: "file-5",
                    name: "Profile.png",
                    type: "file",
                    extension: "png",
                },
                {
                    id: "folder-2-1",
                    name: "Screenshots",
                    type: "folder",
                    children: [
                        {
                            id: "file-6",
                            name: "Screenshot-01.png",
                            type: "file",
                            extension: "png",
                        },
                    ],
                },
            ],
        },
        {
            id: "folder-3",
            name: "Projects",
            type: "folder",
            children: [
                {
                    id: "folder-3-1",
                    name: "React App",
                    type: "folder",
                    children: [
                        {
                            id: "file-7",
                            name: "App.jsx",
                            type: "file",
                            extension: "jsx",
                        },
                        {
                            id: "file-8",
                            name: "package.json",
                            type: "file",
                            extension: "json",
                        },
                    ],
                },
            ],
        },
        {
            id: "file-9",
            name: "Introduction.mp4",
            type: "file",
            extension: "mp4",
        },
    ],
};

const FileExplorer = () => {
    return (
        <div className="min-h-screen min-w-full">
            <Folder data={CONFIG} />
        </div>
    )
}

export default FileExplorer