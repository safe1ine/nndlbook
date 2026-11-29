import React,{memo,useDeferredValue,useMemo} from 'react';
import {Typography} from '@mantine/core';
import {renderChatMarkdown} from './chatMarkdown.mjs';

export default memo(function ChatMarkup({text}){
  const value=useDeferredValue(text);
  const html=useMemo(()=>renderChatMarkdown(value),[value]);
  return <Typography className="chat-markdown" dangerouslySetInnerHTML={{__html:html}}/>;
});
