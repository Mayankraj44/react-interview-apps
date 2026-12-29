import { useState } from 'react'
import { File } from './File'

export const Folder = ({ data }) => {
    const [show, setShow] = useState(true)

    return (
        <div className='ml-4 r p-2'>
            <div className='flex justify-between cursor-pointer' onClick={() => setShow(p => !p)}>
                <div className='flex'>
                    <div className={`${show ? '' : 'carret-hidden'} mr-1`}>&gt;</div>
                    <p>{data.name}</p>
                </div>
            </div>
            <div className={`${show ? 'block' : 'hidden'}`}>
                {data?.children?.map((child) => {
                    if (child.type === "file") {
                        return <File key={child.id ?? child.name} data={child} />
                    }
                    return <Folder key={child.id ?? child.name} data={child} />
                })}
            </div>

        </div>
    )
}
