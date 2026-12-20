import { useCallback, useEffect, useRef, useState } from 'react'
import { END } from '../core/model'
import { endTime } from './common'

export const FIRST = 4*3600 + 38*60
export function usePlayback() {
  const [t,setT]=useState(FIRST)
  const [playing,setPlaying]=useState(false)
  const [speed,setSpeed]=useState(6)
  const exact=useRef(FIRST)
  const seek = useCallback((next:number)=>{
    exact.current=endTime(next)
    setT(exact.current)
    if (exact.current===END) setPlaying(false)
  },[])
  const toggle = useCallback(()=>{
    if (exact.current>=END)seek(0)
    setPlaying(p=>!p)
  },[seek])
  useEffect(()=>{
    if (!playing)return
    let last=performance.now(), painted=last, id=0
    function tick(now:number){
      const delta=Math.max(0,(now-last)/1000)
      last=now
      exact.current=Math.min(END,exact.current+speed*delta)
      if(now-painted>=80 || exact.current>=END){
        setT(Math.floor(exact.current))
        painted=now
      }
      if(exact.current<END) id=requestAnimationFrame(tick)
      else setPlaying(false)
    }
    function hide(){if(document.hidden)setPlaying(false)}
    id=requestAnimationFrame(tick)
    document.addEventListener('visibilitychange',hide)
    return ()=>{
      document.removeEventListener('visibilitychange',hide)
      cancelAnimationFrame(id)
      setT(Math.floor(exact.current))
    }
  },[playing,speed])
  return {t,exact,seek,speed,setSpeed,playing,setPlaying,toggle}
}
export type Playback = ReturnType<typeof usePlayback>
