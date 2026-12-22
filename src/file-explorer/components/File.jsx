import React from 'react'

export const File = ({ data }) => {
    console.log(data)
    return (
        <div className='ml-4'>{data?.name}</div>
    )
}
