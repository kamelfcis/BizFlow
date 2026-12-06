import React from 'react';

const sectionLabels={
  practicaladvice:'Practical advice',
  practical_advice:'Practical advice',
  keytakeaways:'Key takeaways'
};

function markdownFromValue(value){
  if(typeof value==='string')return value;
  if(Array.isArray(value))return value.map(item=>`- ${String(item)}`).join('\n');
  if(value&&typeof value==='object')return Object.entries(value).map(([key,item])=>`**${key.replace(/([A-Z])/g,' $1')}:**\n${markdownFromValue(item)}`).join('\n\n');
  return String(value??'');
}

function normalizeMessage(content){
  let text=String(content||'').trim();
  const fenced=text.match(/^```(?:json|markdown|md)?\s*([\s\S]*?)\s*```$/i);
  if(fenced)text=fenced[1].trim();
  try{
    const parsed=JSON.parse(text);
    if(typeof parsed==='string')return parsed;
    if(Array.isArray(parsed))return markdownFromValue(parsed);
    if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed)){
      const entries=Object.entries(parsed);
      if(entries.length){
        const answer=parsed.answer??parsed.response??parsed.message;
        const sections=entries.filter(([key])=>!['answer','response','message'].includes(key.toLowerCase()))
          .map(([key,value])=>`**${sectionLabels[key.toLowerCase()]||key.replace(/([A-Z])/g,' $1')}:**\n${markdownFromValue(value)}`);
        return [typeof answer==='string'?answer:answer!==undefined?markdownFromValue(answer):'',...sections].filter(Boolean).join('\n\n');
      }
    }
  }catch{}
  if(!text.includes('\n')&&text.includes('\\n'))text=text.replace(/\\n/g,'\n').replace(/\\"/g,'"');
  return text;
}

function inlineContent(text){
  return text.split(/(\*\*[^*]+\*\*|__[^_]+__|`[^`]+`|\*[^*\n]+\*)/g).map((part,index)=>{
    if(part.startsWith('**')&&part.endsWith('**'))return <strong key={index} className="font-bold text-white">{part.slice(2,-2)}</strong>;
    if(part.startsWith('__')&&part.endsWith('__'))return <strong key={index} className="font-bold text-white">{part.slice(2,-2)}</strong>;
    if(part.startsWith('`')&&part.endsWith('`'))return <code key={index} className="rounded bg-[#06152c] px-1.5 py-0.5 text-cyan-200">{part.slice(1,-1)}</code>;
    if(part.startsWith('*')&&part.endsWith('*'))return <em key={index}>{part.slice(1,-1)}</em>;
    return part;
  });
}

const isBullet=line=>/^\s*[-*•]\s+/.test(line);
const isNumbered=line=>/^\s*\d+[.)]\s+/.test(line);
const isHeading=line=>/^#{1,4}\s+/.test(line)||/^\*\*[^*]+\*\*:?\s*$/.test(line);
const isBlock=line=>isBullet(line)||isNumbered(line)||isHeading(line)||/^\s*>\s?/.test(line);

function renderBlocks(text){
  const lines=text.replace(/\r\n?/g,'\n').split('\n'),blocks=[];
  for(let i=0;i<lines.length;){
    const line=lines[i].trim();
    if(!line){i++;continue}
    if(/^#{1,4}\s+/.test(line)){
      blocks.push(<h3 key={i} className="mt-4 text-base font-extrabold tracking-tight text-white first:mt-0">{inlineContent(line.replace(/^#{1,4}\s+/,''))}</h3>);i++;continue;
    }
    if(/^\*\*[^*]+\*\*:?\s*$/.test(line)){
      blocks.push(<h3 key={i} className="mt-4 text-sm font-bold text-cyan-200 first:mt-0">{inlineContent(line.replace(/:?\s*$/,'').replace(/^\*\*|\*\*$/g,''))}</h3>);i++;continue;
    }
    if(isBullet(line)){
      const items=[];
      while(i<lines.length&&isBullet(lines[i].trim())){
        items.push(<li key={i}>{inlineContent(lines[i].trim().replace(/^[-*•]\s+/,''))}</li>);
        i++;
      }
      blocks.push(<ul key={`ul-${i}`} className="my-2 list-disc space-y-1.5 pl-5 marker:text-cyan-300">{items}</ul>);continue;
    }
    if(isNumbered(line)){
      const items=[];
      while(i<lines.length&&isNumbered(lines[i].trim())){
        items.push(<li key={i}>{inlineContent(lines[i].trim().replace(/^\d+[.)]\s+/,''))}</li>);
        i++;
      }
      blocks.push(<ol key={`ol-${i}`} className="my-2 list-decimal space-y-1.5 pl-5 marker:text-cyan-300">{items}</ol>);continue;
    }
    if(/^>/.test(line)){
      blocks.push(<blockquote key={i} className="border-l-2 border-cyan-400/60 pl-3 italic text-slate-300">{inlineContent(line.replace(/^>\s?/,''))}</blockquote>);i++;continue;
    }
    const paragraph=[line];i++;
    while(i<lines.length&&lines[i].trim()&&!isBlock(lines[i].trim())){
      paragraph.push(lines[i].trim());
      i++;
    }
    blocks.push(<p key={i} className="my-2 leading-7 text-slate-200 first:mt-0 last:mb-0">{inlineContent(paragraph.join(' '))}</p>);
  }
  return blocks;
}

export default function FormattedMessage({content}){
  return <div className="text-sm leading-7">{renderBlocks(normalizeMessage(content))}</div>;
}
